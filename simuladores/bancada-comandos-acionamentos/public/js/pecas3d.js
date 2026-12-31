/* Bancada CFW500 - peças 3D dos componentes, em medida real (mm). Cada peça é montada com formas de cantos arredondados e
 * juntada por material (menos chamadas de desenho). Medidas de catálogo e o que foi proporcionado: docs/fontes.md.
 * Uso: const P = SIM.criaPecas3D(THREE, { mat, placaTex, txt, aniso }) -> P.disjuntor(), P.contatora()... (grupos em metros, frente para +Z, fundo em z = 0) */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  SIM.criaPecas3D = function (T, { mat, placaTex, txt, leve }) {
    const MM = 0.001, fis = {};
    /** material físico com verniz (plástico brilhante, pintura) */
    const verniz = (cor, o) => { if (leve) { const { clearcoat, clearcoatRoughness, ...q } = o || {}; return mat(cor, Object.assign({ roughness: 0.42 }, q)); } const k = cor + JSON.stringify(o || {}); return fis[k] || (fis[k] = new T.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 }, o))); };
    const M = {
      zinco: mat(0xc3c8cc, { metalness: 0.9, roughness: 0.34 }), cromo: mat(0xdfe3e6, { metalness: 1, roughness: 0.14 }), cromoAc: mat(0xc2c7cb, { metalness: 0.92, roughness: 0.27 }), latao: mat(0xd9b65a, { metalness: 0.95, roughness: 0.28 }),
      alu: mat(0xc7ccd0, { metalness: 0.85, roughness: 0.38 }), preto: mat(0x17191c, { roughness: 0.48 }), pretoBr: verniz(0x101214, { roughness: 0.3, clearcoat: 0.6 }), fosco: mat(0x1a1c1f, { roughness: 0.85 }), fundo: mat(0x08090a, { roughness: 0.95 }),
      ral7035: mat(0xdcdedb, { roughness: 0.46 }), ral7035e: mat(0xc3c6c3, { roughness: 0.5 }), grafite: mat(0x34393f, { roughness: 0.55 }), branco: mat(0xf4f4f0, { roughness: 0.4 }),
    };
    // ---------------------------------------------------------------- formas (mm)
    const mx = new T.Matrix4(), eu = new T.Euler(), qt = new T.Quaternion(), um = new T.Vector3(1, 1, 1);
    const cacheG = {}; const geo = (k, f) => cacheG[k] || (cacheG[k] = f());
    const forma = (w, h, r) => { const s = new T.Shape(), a = w / 2, b = h / 2; r = Math.min(r, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); if (r) s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); if (r) s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); if (r) s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); if (r) s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
    /** bloco de w x h x d com cantos de raio r e chanfro b na frente; centro em x e y, de z = 0 a z = d */
    const gBloco = (w, h, d, r = 2, b = 0.8) => geo(`b${w},${h},${d},${r},${b}`, () => { b = Math.min(b, d * 0.45); const q = new T.ExtrudeGeometry(forma(w - 2 * b, h - 2 * b, Math.max(0.01, r - b)), { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: leve ? 1 : 2, curveSegments: leve ? 2 : 5 }); q.translate(0, 0, b); return q; });
    /** sólido de revolução: pontos [raio, z]; eixo em Z */
    const sg = (n) => (leve && n > 8 ? Math.max(8, Math.ceil(n * 0.5)) : n);                       // no celular, metade dos gomos
    const gTorno = (pts, seg = 32) => geo('t' + pts.join() + seg, () => { const q = new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), sg(seg)); q.rotateX(Math.PI / 2); return q; });
    const gCil = (r, h, seg = 24, r2 = r) => geo(`c${r},${h},${seg},${r2}`, () => { const q = new T.CylinderGeometry(r2, r, h, sg(seg)); q.rotateX(Math.PI / 2); q.translate(0, 0, h / 2); return q; });
    const gCaixa = (w, h, d) => geo(`x${w},${h},${d}`, () => { const q = new T.BoxGeometry(w, h, d); q.translate(0, 0, d / 2); return q; });
    /** perfil fechado [y, z] extrudado em x (largura w, centrado) */
    const gPerfil = (pts, w, b = 0.5) => geo('p' + pts.join() + w + b, () => { const s = new T.Shape(); pts.forEach(([y, z], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); const q = new T.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 1, curveSegments: 4 }); q.translate(0, 0, -(w - 2 * b) / 2); q.rotateY(-Math.PI / 2); return q; });   // forma no plano (z, y); a extrusão vira X
    /** estrela arredondada: botões recartilhados */
    const gRecartilho = (r, fundo, n, h, conico = 0.93) => geo(`r${r},${fundo},${n},${h}`, () => { const s = new T.Shape(), K = n * (leve ? 4 : 8); for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2, q = r - fundo * (0.5 + 0.5 * Math.cos(a * n)) ** 2; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } const q = new T.ExtrudeGeometry(s, { depth: h - 1.2, bevelEnabled: true, bevelSize: 0.9, bevelOffset: -0.9, bevelThickness: 0.6, bevelSegments: 2 }); q.translate(0, 0, 0.6); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 - (1 - conico) * p.getZ(i) / h; p.setX(i, p.getX(i) * f); p.setY(i, p.getY(i) * f); } q.computeVertexNormals(); return q; });

    /** Junta de peças: põe geometrias em mm e, no fim, devolve um grupo em metros com uma malha por material. */
    function junta() {
      const mapa = new Map();
      const J = {
        poe(gm, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, esc) { const A = mapa.get(m) || mapa.set(m, []).get(m); mx.compose(new T.Vector3(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz)), esc ? new T.Vector3(...esc) : um); A.push([gm, mx.clone()]); return J; },
        bloco: (w, h, d, m, x, y, z, r, b) => J.poe(gBloco(w, h, d, r, b), m, x, y, z), caixa: (w, h, d, m, x, y, z, rx, ry, rz) => J.poe(gCaixa(w, h, d), m, x, y, z, rx, ry, rz),
        cil: (r, h, m, x, y, z, seg, r2) => J.poe(gCil(r, h, seg, r2), m, x, y, z), torno: (pts, m, x, y, z, seg) => J.poe(gTorno(pts, seg), m, x, y, z),
        /** parafuso de cabeça redonda com fenda Phillips */
        parafuso(r, x, y, z, ang = 0.4, m = M.zinco) { J.torno([[0, 0.62 * r], [r * 0.55, 0.55 * r], [r * 0.88, 0.32 * r], [r, 0.06 * r], [r, 0]].reverse(), m, x, y, z, 18); for (const a of [0, Math.PI / 2]) J.poe(gCaixa(r * 1.05, r * 0.2, 0.18), M.fundo, x, y, z + 0.6 * r - 0.08, 0, 0, ang + a); return J; },
        /** borne de aperto: poço quadrado com o parafuso no fundo */
        poco(w, h, x, y, z, m = M.fundo) { J.poe(gCaixa(w, h, 0.25), m, x, y, z); J.poe(gCil(Math.min(w, h) * 0.4, 0.5, 16), M.zinco, x, y, z + 0.1); for (const a of [0.35, 0.35 + Math.PI / 2]) J.poe(gCaixa(Math.min(w, h) * 0.66, Math.min(w, h) * 0.12, 0.12), M.fundo, x, y, z + 0.55, 0, 0, a); return J; },
        fecha(sombra = true) {
          const gr = new T.Group();
          for (const [m, L] of mapa) {
            let nv = 0; const pr = L.map(([q, M4]) => { const u = q.index ? (q.userData.solta || (q.userData.solta = q.toNonIndexed())) : q; nv += u.attributes.position.count; return [u, M4]; });
            const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3); let o = 0; const v = new T.Vector3(), nm = new T.Matrix3();
            for (const [u, M4] of pr) { const p = u.attributes.position, n = u.attributes.normal; nm.getNormalMatrix(M4); const inv = M4.determinant() < 0; for (let i = 0; i < p.count; i++) { const k = inv ? i - (i % 3) + 2 - (i % 3) : i; v.fromBufferAttribute(p, k).applyMatrix4(M4); P[o] = v.x * MM; P[o + 1] = v.y * MM; P[o + 2] = v.z * MM; v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z; o += 3; } }
            const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('normal', new T.BufferAttribute(N, 3)); const o2 = new T.Mesh(q, m); o2.castShadow = sombra; o2.receiveShadow = true; gr.add(o2);
          }
          if (SIM.oclusao && !leve) SIM.oclusao(T, gr); return gr;
        },
      };
      return J;
    }
    /** etiqueta impressa (mm), com cantos arredondados */
    function etiqueta(w, h, des, z = 0, r = 0.8, esc = 10, o) { const s = new T.ShapeGeometry(forma(w * MM, h * MM, r * MM), 5), p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (w * MM) + 0.5, p.getY(i) / (h * MM) + 0.5); const m = new T.Mesh(s, new T.MeshStandardMaterial(Object.assign({ map: placaTex(w, h, des, esc), roughness: 0.5 }, o))); m.position.z = z * MM; m.receiveShadow = true; return m; }
    const poe = (pai, f, x = 0, y = 0, z) => { f.position.x = x * MM; f.position.y = y * MM; if (z !== undefined) f.position.z = z * MM; pai.add(f); return f; };
    const trilhoDIN = (J, w, y = 0) => { for (const s of [-1, 1]) J.caixa(w, 4.6, 1, M.zinco, 0, y + s * 15.2, 6.5); J.caixa(w, 27, 1, M.zinco, 0, y, 0.2); for (const s of [-1, 1]) J.caixa(w, 1, 6.5, M.zinco, 0, y + s * 13.2, 0.3); return J; };

    // ================================================================ borne de segurança de 4 mm (IEC 61010, furo de painel de 12 mm): flange, camisa isolante e o contato de latão no fundo
    const PF_BORNE = [[7.5, 0], [7.5, 1.5], [7, 2.2], [6.3, 2.4], [6.3, 8.6], [5.9, 9.3], [4.9, 9.4], [4.5, 8.9], [4.5, 1]], PF_LATAO = [[2.9, 0.8], [2.9, 6], [2.6, 6.3], [2.05, 6.3], [2.05, 0.8]];
    function borneEm(J, m, x, y, z = 0) { J.torno(PF_BORNE, m, x, y, z, 26); J.torno(PF_LATAO, M.latao, x, y, z, 16); J.cil(4.55, 0.3, M.fundo, x, y, z + 0.7, 20); return J; }
    /** pino banana de segurança com camisa, pega estriada e alívio do cabo. Eixo em Y, da ponta (y = −) para o cabo (y = +), centro como o cilindro de antes. */
    const gPlugue = () => geo('plugue', () => { const L = [[0, -20], [3.9, -20], [3.95, -4], [6.2, -3.2], [6.3, 1]]; for (let i = 0; i < 6; i++) L.push([5.6, 1.6 + i * 1.9], [6.1, 2.5 + i * 1.9]); L.push([5.7, 13.4], [4.6, 15], [3.3, 20], [2.7, 24], [0, 24]); const q = new T.LatheGeometry(L.map(([r, y]) => new T.Vector2(r * MM, y * MM)), 16); return q; });

    // ================================================================ placa do módulo didático: chapa com chanfro, quatro parafusos e a serigrafia na frente
    function placa(w, h, tex) {
      const J = junta(); J.bloco(w, h, 11.6, mat(0xc4c8c6, { roughness: 0.5, metalness: 0.1 }), 0, 0, 0, 4.5, 1); const face = etiqueta(w - 2, h - 2, () => {}, 11.75, 3.6, 0.1); face.material.map.dispose(); face.material = new T.MeshStandardMaterial({ map: tex, roughness: 0.58 });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) J.parafuso(3.1, sx * (w / 2 - 6.6), sy * (h / 2 - 8.4), 11.75, sx * 0.7 + sy * 0.4);
      return { J, face };
    }

    // ================================================================ comando e sinalização Ø 22 mm (linha WEG CSW)
    const AROS = [[10.9, 0], [15, 0], [15, 1], [14.6, 2.6], [13.7, 4.2], [12.5, 5.2], [11.7, 5.3], [11.3, 4.6], [11.3, 0]];
    const aro22 = () => junta().torno(AROS, M.cromoAc, 0, 0, 0, 44).torno([[11.35, 0.2], [11.35, 1.2], [9, 1.2]], M.fundo, 0, 0, 0, 30);
    /** tecla rebaixada do pulsador, com a face levemente côncava */
    const tecla22 = (cor) => junta().torno([[11, -7], [11, 5.4], [10.6, 6.2], [9.8, 6.5], [8.6, 6.2], [5, 5.7], [0, 5.5]], verniz(cor, { roughness: 0.34 }), 0, 0, 0, 40).fecha();
    function manopla22() {                                           // seletor de manopla curta, com o traço branco
      const J = junta(); J.torno([[11, -4], [11, 4.6], [10.4, 5.6], [0, 5.8]], M.preto, 0, 0, 0, 40); J.poe(gBloco(9.6, 25.5, 13.5, 4.4, 1.6), verniz(0x1a1c1f, { roughness: 0.4 }), 0, 1.4, 5); J.caixa(1.7, 11, 0.3, M.branco, 0, 6.4, 18.45); J.caixa(1.7, 0.4, 8, M.branco, 0, 13.95, 9); return J.fecha();
    }
    function cogumelo() {                                            // botão de emergência: cogumelo de 40 mm, trava ao apertar, destrava girando
      const J = junta(), vm = verniz(0xc4161c, { roughness: 0.32, clearcoat: 0.6 }); J.cil(11, 16, mat(0x9aa0a5, { roughness: 0.5, metalness: 0.2 }), 0, 0, -8, 32); J.torno([[10.5, 6.5], [18.4, 7.2], [19.8, 8.6], [20, 10.5], [20, 14.5], [19.2, 17.6], [16.6, 19.9], [12, 21], [6, 21.4], [0, 21.5]], vm, 0, 0, 0, 48);
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; J.poe(gBloco(2, 6.2, 1, 0.9, 0.35), vm, Math.cos(a) * 19.5, Math.sin(a) * 19.5, 12.4, Math.PI / 2, 0, 0); }
      const gr = J.fecha(), se = etiqueta(27, 27, (x) => { x.clearRect(-14, -14, 28, 28); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 1.5; for (const a0 of [0, Math.PI]) { x.save(); x.rotate(a0); x.beginPath(); x.arc(0, 0, 9.6, -2.4, -0.75); x.stroke(); x.translate(Math.cos(-0.75) * 9.6, Math.sin(-0.75) * 9.6); x.rotate(-0.75 + Math.PI / 2); x.beginPath(); x.moveTo(4, 0); x.lineTo(-0.6, -2.9); x.lineTo(-0.6, 2.9); x.closePath(); x.fill(); x.restore(); } }, 21.75, 13.4, 10, { transparent: true, depthWrite: false, roughness: 0.4 }); gr.add(se); return gr;
    }
    const placaEmerg = () => { const J = junta(); J.cil(33, 1.4, mat(0xf0c000, { roughness: 0.45 }), 0, 0, 0, 56); const gr = J.fecha(), e = etiqueta(65, 65, (x) => { x.fillStyle = '#f3c300'; x.fillRect(-33, -33, 66, 66); x.strokeStyle = '#16181a'; x.lineWidth = 0.5; x.beginPath(); x.arc(0, 0, 31.6, 0, 7); x.stroke(); const T1 = 'EMERGÊNCIA'; for (const c0 of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) { x.font = '800 5.8px Arial, Helvetica, sans-serif'; const lg = [...T1].map((ch) => x.measureText(ch).width + 0.75), tot = lg.reduce((p, q) => p + q, 0); let ac = -tot / 2; [...T1].forEach((ch, i) => { const a = c0 + (ac + lg[i] / 2) / 26.6; ac += lg[i]; x.save(); x.translate(Math.cos(a) * 26.6, Math.sin(a) * 26.6); x.rotate(a + Math.PI / 2); txt(x, ch, 5.8, 0, 0, '#111', 800); x.restore(); }); } }, 1.5, 32.4); gr.add(e); return gr; };
    /** lente do sinaleiro: ranhuras concêntricas e o LED atrás. O material aceso é de quem chama. */
    const lente22 = (m) => { const L = [[11.1, 0], [11.1, 8.4], [10.6, 9.4]]; for (let i = 0; i < 6; i++) L.push([9.9 - i * 1.6, 9.9 + i * 0.16], [9.2 - i * 1.6, 9.55 + i * 0.16]); L.push([0, 10.6]); return junta().torno(L, m, 0, 0, 0, 44).fecha(); };

    // ================================================================ chave geral rotativa (tipo WEG MSW): espelho amarelo de 65 mm, manopla vermelha com furos para cadeado
    function seccionadora() {
      const fixo = junta(); fixo.bloco(65, 65, 3.4, mat(0xf2c200, { roughness: 0.42 }), 0, 0, 0, 6, 0.9); for (const sx of [-1, 1]) for (const sy of [-1, 1]) fixo.parafuso(2.3, sx * 27, sy * 27, 3.4, sx + sy * 0.3); fixo.torno([[25, 3.3], [25, 5], [24, 6], [21, 6.2]], mat(0xdcae00, { roughness: 0.45 }), 0, 0, 0, 48);
      const gf = fixo.fecha(); const et = etiqueta(62, 62, (x) => { x.clearRect(-32, -32, 64, 64); const c = '#17191b'; txt(x, '0', 9.5, -20.5, -17.5, c, 800); txt(x, 'DESL', 3.6, -20.5, -10.6, c, 800); txt(x, 'I', 9.5, 20.5, -17.5, c, 800); txt(x, 'LIGA', 3.6, 20.5, -10.6, c, 800); txt(x, 'WEG', 4.4, 0, 28.6, c, 800); }, 3.55, 5, 10, { transparent: true, depthWrite: false }); gf.add(et);
      const J = junta(), vm = verniz(0xc9181e, { roughness: 0.38 }); J.torno([[21.5, 5], [21.5, 12], [20.4, 13.4], [0, 13.8]], vm, 0, 0, 0, 48); J.poe(gBloco(18, 60, 17, 7, 2.2), vm, 0, 3, 12); for (let i = 0; i < 3; i++) J.poe(gBloco(18.3, 5.4, 5.2, 2.4, 0.2), M.fundo, 0, -9 - i * 7.4, 17.5); J.poe(gCaixa(2.4, 13, 0.3), M.branco, 0, 22, 28.95); J.poe(gCaixa(2.4, 0.4, 7), M.branco, 0, 32.95, 18);
      return { fixo: gf, manopla: J.fecha() };
    }
    /** sinalizador de 10 mm com aro cromado; lente = material aceso por quem chama */
    const lampada10 = (m, r = 5) => { const gr = junta().torno([[r, 0], [r + 1.9, 0], [r + 1.9, 1.1], [r + 1.1, 2.3], [r + 0.2, 2.5], [r, 1.8]], M.cromo, 0, 0, 0, 28).fecha(); gr.add(junta().torno([[r, 0], [r, 2.6], [r * 0.86, 4], [r * 0.5, 4.9], [0, 5.2]], m, 0, 0, 0, 24).fecha(false)); return gr; };

    // ================================================================ minidisjuntor tripolar WEG MDWH-C10-3 no trilho DIN: 54 x 79 mm, 65,4 mm de profundidade
    function disjuntor() {
      const J = junta(), B = M.ral7035, PF = [[-39.5, 3], [-39.5, 42], [-37.5, 44], [-23.5, 44], [-22.5, 45], [-22.5, 58.6], [-21, 60], [21, 60], [22.5, 58.6], [22.5, 45], [23.5, 44], [37.5, 44], [39.5, 42], [39.5, 3]];
      trilhoDIN(J, 74); for (let i = -1; i <= 1; i++) { const X = i * 18; J.poe(gPerfil(PF, 17.75, 0.45), B, X, 0, 0);
        for (const s of [-1, 1]) { J.cil(4.2, 0.4, M.fundo, X, s * 31.5, 43.75, 24); J.cil(3.5, 0.5, M.zinco, X, s * 31.5, 43.9, 20); for (const a of [0.5, 0.5 + Math.PI / 2]) J.poe(gCaixa(5.6, 0.9, 0.2), M.fundo, X, s * 31.5, 44.35, 0, 0, a); J.poe(gCaixa(9.6, 9.6, 0.5), M.fundo, X, s * 39.3, 27, s * -Math.PI / 2); J.caixa(5.4, 0.5, 5.2, M.zinco, X, s * 39.6, 24.4); }
        J.caixa(11.6, 20.5, 0.4, M.fundo, X, 4.8, 59.75); J.caixa(8.2, 3.4, 0.3, M.fundo, X, -8.2, 59.9); }
      const gr = J.fecha(); poe(gr, etiqueta(52.6, 9.4, (x) => { x.fillStyle = '#e4e6e3'; x.fillRect(-27, -5, 54, 10); x.textAlign = 'left'; txt(x, 'WEG', 4.1, -25, -1.5, '#0b3f8a', 800); txt(x, 'MDWH-C10-3', 2.5, -25, 2.6, '#22282e'); x.textAlign = 'center'; txt(x, 'C10', 6.6, 0.5, -0.2, '#15181b', 800); x.textAlign = 'left'; txt(x, '400 V~', 2.5, 10.5, -1.9, '#22282e'); x.strokeStyle = '#22282e'; x.lineWidth = 0.35; x.strokeRect(10.6, 0.4, 7.6, 3.2); txt(x, '3', 2.4, 19.5, 2.1, '#22282e'); x.textAlign = 'center'; }, 60.15, 0.4, 12), 0, -15.9);
      const etq = (t, y) => poe(gr, etiqueta(50, 3.4, (x) => { x.clearRect(-27, -3, 54, 6); t.forEach((s, i) => txt(x, s, 3.1, (i - 1) * 18, 0, '#22282e', 700)); }, 60.15, 0.1, 12, { transparent: true, depthWrite: false }), 0, y); etq(['1', '3', '5'], 19.4);
      const A = junta(), al = verniz(0x202429, { roughness: 0.42 }); for (let i = -1; i <= 1; i++) A.poe(gBloco(11, 8.6, 17, 2, 0.8), al, i * 18, 0, 3.5); A.poe(gBloco(47, 5.4, 6, 2, 0.8), al, 0, 0, 12.5); const alav = A.fecha(), eixo = new T.Group(); eixo.add(alav); poe(gr, eixo, 0, 4.8, 52);
      const flagM = new T.MeshStandardMaterial({ color: 0x2e8b3d, roughness: 0.4 }), fl = junta(); for (let i = -1; i <= 1; i++) fl.caixa(7.6, 2.8, 0.3, flagM, i * 18, -8.2, 60.05); gr.add(fl.fecha(false));
      return { gr, alav: eixo, flagM };
    }

    // ================================================================ minicontator WEG CWC07 (45 x 58 x 52 mm) no trilho DIN, com bloco de contato auxiliar frontal
    function contatora() {
      const J = junta(), B = M.ral7035, PF = [[-29, 4], [-29, 33], [-27.5, 34.5], [-19, 34.5], [-18, 35.5], [-18, 50.6], [-16.6, 52], [16.6, 52], [18, 50.6], [18, 35.5], [19, 34.5], [27.5, 34.5], [29, 33], [29, 4]];
      trilhoDIN(J, 62); J.poe(gPerfil(PF, 45, 0.8), B); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const X = -17.2 + i * 8.6; J.poco(6.6, 7, X, s * 23.4, 34.45); if (i) J.caixa(0.7, 9.4, 3, M.ral7035e, X - 4.3, s * 23.4, 34.2); J.poe(gCaixa(5.4, 5, 0.4), M.fundo, X, s * 28.85, 20, s * -Math.PI / 2); }
      for (const s of [-1, 1]) J.caixa(0.4, 30, 14, M.ral7035e, s * 22.45, 0, 12);
      J.caixa(9.6, 11.6, 0.3, M.fundo, 0, 7, 51.9);                                                        // janela do sinalizador de estado
      J.bloco(38, 17.5, 21, mat(0x4a5057, { roughness: 0.5 }), 0, -8.2, 51.6, 1.6, 0.8); for (const s of [-1, 1]) J.poco(6.6, 7, s * 11.5, -9.4, 72.5);      // bloco auxiliar frontal
      const gr = J.fecha(), T5 = (t, y) => poe(gr, etiqueta(42, 3.2, (x) => { x.fillStyle = '#d3d6d3'; x.fillRect(-22, -2, 44, 4); t.forEach((s, i) => txt(x, s, 2.4, -17.2 + i * 8.6, 0.1, '#15181b', 700)); }, 52.12, 0.2, 14), 0, y);
      T5(['A1', '1L1', '3L2', '5L3', '13'], 15.7);
      poe(gr, etiqueta(12.5, 9, (x) => { x.fillStyle = '#d9dcd9'; x.fillRect(-7, -5, 14, 10); txt(x, 'WEG', 4.6, 0, -1.6, '#0b3f8a', 800); txt(x, 'CWC07', 2.7, 0, 2.4, '#22282e'); }, 52.12, 0.3, 14), -13.6, 7.6); poe(gr, etiqueta(12.5, 9, (x) => { x.fillStyle = '#d9dcd9'; x.fillRect(-7, -5, 14, 10); txt(x, '24 Vcc', 2.9, 0, -1.7, '#b3261e', 800); txt(x, '7 A AC-3', 2.2, 0, 2, '#22282e'); }, 52.12, 0.3, 14), 13.6, 7.6);
      poe(gr, etiqueta(36, 4, (x) => { x.fillStyle = '#4a5057'; x.fillRect(-19, -3, 38, 6); txt(x, '21', 2.7, -11.5, 0, '#fff'); txt(x, '22', 2.7, 11.5, 0, '#fff'); txt(x, 'NF', 2.7, 0, 0, '#ffb3ad', 800); }, 72.75, 0.3, 12), 0, -2.6);
      const flagM = new T.MeshStandardMaterial({ roughness: 0.45 }), fA = placaTex(8.4, 8.4, (x) => { x.fillStyle = '#2e9e4a'; x.fillRect(-5, -5, 10, 10); txt(x, 'O', 6.4, 0, 0.3, '#fff', 800); }, 12), fF = placaTex(8.4, 8.4, (x) => { x.fillStyle = '#c4161c'; x.fillRect(-5, -5, 10, 10); txt(x, 'I', 6.8, 0, 0.3, '#fff', 800); }, 12); flagM.map = fA; const fl = new T.Mesh(new T.PlaneGeometry(8.4 * MM, 8.4 * MM), flagM); poe(gr, fl, 0, 7, 51.4 + 0.9);
      return { gr, estado: (f) => { const t = f ? fF : fA; if (flagM.map !== t) { flagM.map = t; flagM.needsUpdate = true; } fl.position.y = (f ? 6.2 : 7) * MM; fl.position.z = (f ? 52.22 : 52.4) * MM; } };
    }

    // ================================================================ fonte chaveada tipo WEG PSS24-W/2,5: caixa metálica pintada de 50,7 x 126,4 x 111 mm, bornes na frente
    function fonte() {
      const J = junta(), cx = verniz(0x3a4047, { roughness: 0.5, metalness: 0.25, clearcoat: 0.2 }), D = 111; trilhoDIN(J, 68); J.bloco(50.7, 126.4, D - 6, cx, 0, 0, 5.5, 1.6, 0.7);
      for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) J.poe(gBloco(28, 2.6, 0.5, 1.25, 0.1), M.fundo, sx * 25.3, 28 - i * 7, 40 + k * 36, 0, sx * Math.PI / 2, 0);
      for (let i = 0; i < 5; i++) for (const sy of [-1, 1]) J.poe(gBloco(34, 2.6, 0.5, 1.25, 0.1), M.fundo, 0, sy * 63.1, 34 + i * 12, sy * -Math.PI / 2);
      const reg = (y, n, w) => { J.bloco(w, 12.5, 11, M.preto, 0, y, D - 1.2, 0.8, 0.4); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * (w / n); J.poco(6.4, 6.4, X, y + 0.6, D + 9.8); if (i) J.caixa(0.9, 12, 2.4, M.preto, X - w / n / 2, y, D + 9.4); } }; reg(49, 3, 33); reg(-49, 4, 40);
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) J.parafuso(1.9, sx * 21.8, sy * 38.4, D - 0.6, sx * 0.6 + sy);
      const gr = J.fecha(); poe(gr, etiqueta(45, 70, (x) => { x.fillStyle = '#e9ebea'; x.beginPath(); x.roundRect(-22.5, -35, 45, 70, 1.6); x.fill(); const c = '#1b2026'; txt(x, 'WEG', 8, 0, -27, '#0b3f8a', 800); txt(x, 'FONTE CHAVEADA', 2.9, 0, -20.4, c); txt(x, 'PSS24-W/2,5', 5, 0, -14.6, c, 800); x.strokeStyle = '#8b949b'; x.lineWidth = 0.35; x.beginPath(); x.moveTo(-19, -10.6); x.lineTo(19, -10.6); x.stroke();
        [['ENTRADA', '90–250 Vca'], ['', '47–63 Hz'], ['SAÍDA', '24 Vcc'], ['', '2,5 A']].forEach(([a, b], i) => { x.textAlign = 'left'; txt(x, a, 2.8, -19, -6 + i * 5, '#5a646c'); x.textAlign = 'right'; txt(x, b, 3.4, 19, -6 + i * 5, c, 800); }); x.textAlign = 'center'; txt(x, '24 V OK', 2.8, 5, 18, c); txt(x, 'L          N          ⏚', 3.2, 0, -32.6, c, 800); txt(x, '+24 V      0 V      ALARME', 2.9, 0, 32.2, c, 800); }, D - 0.4, 1.4, 11), 0, 0);
      const ledM = new T.MeshStandardMaterial({ color: 0x1d4a26, emissive: 0x30ff60, emissiveIntensity: 0, roughness: 0.3 }); poe(gr, junta().torno([[2.6, 0], [2.6, 0.9], [1.9, 1.2], [1.7, 0.6]], M.cromoAc, 0, 0, 0, 20).torno([[1.7, 0], [1.7, 1.2], [1, 2], [0, 2.2]], ledM, 0, 0, 0, 16).fecha(false), -5, -18, D - 0.4);
      return { gr, ledM };
    }

    // ================================================================ knobs, visor e gerador
    /** knob recartilhado com saia, tampa de alumínio e traço */
    function knob(r, h, saia = 1.25, corTraco = M.branco) { const J = junta(); if (saia) J.torno([[r * saia, 0], [r * saia, 1.6], [r * saia * 0.97, 2.6], [r * 0.9, 3.2]], M.preto, 0, 0, 0, 40); J.poe(gRecartilho(r, r * 0.07, 24, h), mat(0x1b1d20, { roughness: 0.55 }), 0, 0, 1); J.torno([[r * 0.76, h + 0.6], [r * 0.76, h + 1.2], [r * 0.7, h + 1.5], [0, h + 1.55]], M.alu, 0, 0, 0, 36); if (saia) J.caixa(r * 0.12, r * (saia - 0.94), 0.35, corTraco, 0, r * (saia + 0.94) / 2, 2.55); J.caixa(r * 0.13, r * 0.62, 0.25, M.fosco, 0, r * 0.4, h + 1.5); return J.fecha(); }
    function visorGerador() { const J = junta(); J.bloco(98, 52, 9, M.pretoBr, 0, 0, 0, 4, 1.4); J.bloco(86, 40, 0.7, M.fundo, 0, 0, 8.6, 1.5, 0.2); for (const s of [-1, 1]) J.parafuso(2, s * 45.5, 21.8, 8.7, s, M.preto); return J.fecha(); }
    function bascula() { const f = junta(); f.bloco(28, 20, 3, M.pretoBr, 0, 0, 0, 2.2, 0.9); f.bloco(23.4, 15.4, 0.4, M.fundo, 0, 0, 2.8, 0.8, 0.1); const t = junta(), az = verniz(0x1b55b3, { roughness: 0.34 }); t.bloco(22.6, 14.6, 5, az, 0, 0, -1.4, 1, 0.8); const gT = t.fecha(); for (const [s, l] of [[-1, 'V'], [1, 'mA']]) poe(gT, etiqueta(9, 6, (x) => { x.clearRect(-5, -4, 10, 8); txt(x, l, 5, 0, 0.2, '#fff', 800); }, 3.7, 0.2, 14, { transparent: true, depthWrite: false }), s * 5.8, 0); return { fixo: f.fecha(), tecla: gT }; }

    // ================================================================ multímetro de bancada: 84 x 167 x 46 mm (porte do Fluke 117), modelo genérico com capa de borracha. Origem no pé, frente para +Z
    function multimetro(modos) {
      const J = junta(), bor = mat(0xe9a400, { roughness: 0.72 }); const y0 = 83.5; J.bloco(84, 167, 40, bor, 0, y0, -20, 13, 4.5); J.bloco(74, 155, 4.6, mat(0x2b2f34, { roughness: 0.55 }), 0, y0, 18, 9, 1.6);
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) J.poe(gBloco(26, 4.4, 1.8, 2, 0.6), bor, s * 41.4, 50 + i * 8.4, 0, 0, s * Math.PI / 2, 0);
      J.bloco(66, 36, 1.4, M.pretoBr, 0, 131, 22.2, 4, 0.5); J.torno([[26.5, 22.4], [26.5, 23.2], [25.4, 23.8], [21, 23.8], [20.4, 22.6]], M.fosco, 0, 77, 0, 48);
      for (const [x, c] of [[-22, 0x121315], [22, 0xb51a1a]]) { const m = mat(c, { roughness: 0.4 }); J.torno([[8.6, 22.4], [8.6, 24], [7.8, 24.7], [6.2, 24.7], [5.8, 24], [5.8, 21]], m, x, 26, 0, 32); J.torno([[2.9, 21], [2.9, 23.4], [2, 23.4]], M.latao, x, 26, 0, 16); J.cil(5.9, 0.3, M.fundo, x, 26, 22.3, 20); }
      const gr = J.fecha(), face = etiqueta(73, 154, (x) => {
        x.clearRect(-40, -80, 80, 160); txt(x, 'MULTÍMETRO DIGITAL', 4, 0, -72.4, '#f0b21c', 800); 
        const R = 33, cy = 6.5; modos.forEach((m, i) => { const a = (-90 + (i - 2) * 42) * Math.PI / 180, X = Math.cos(a) * R, Y = cy + Math.sin(a) * R; x.strokeStyle = '#aeb6bd'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(Math.cos(a) * 25, cy + Math.sin(a) * 25); x.lineTo(Math.cos(a) * 28, cy + Math.sin(a) * 28); x.stroke();
          if (m === 'V⎓') { txt(x, 'V', 7, X, Y + 1.4, '#fff'); x.fillStyle = '#fff'; x.fillRect(X - 3.4, Y - 5.2, 6.8, 0.8); for (let k = 0; k < 3; k++) x.fillRect(X - 3.4 + k * 2.6, Y - 3.6, 1.6, 0.8); } else if (m === '•)))') { x.fillStyle = '#fff'; x.beginPath(); x.arc(X - 3.4, Y, 1, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 0.9; for (const q of [2.4, 4.2, 6]) { x.beginPath(); x.arc(X - 3.4, Y, q, -0.8, 0.8); x.stroke(); } } else txt(x, m, m === 'OFF' ? 5.4 : 7.4, X, Y, m === 'OFF' ? '#ff8a80' : '#fff'); });
        txt(x, 'COM', 4.4, -22, 70.6 - 26 + 4, '#fff', 800); txt(x, 'V Ω', 4.4, 22, 70.6 - 26 + 4, '#ff8a80', 800); txt(x, 'CAT III 600 V', 3.4, 0, 60.5, '#c6cdd3'); x.strokeStyle = '#f0b21c'; x.lineWidth = 0.5; x.beginPath(); x.moveTo(-12.6, 57); x.lineTo(12.6, 57); x.moveTo(-12.6, 64); x.lineTo(12.6, 64); x.stroke();
      }, 22.75, 8, 9, { transparent: true, depthWrite: false }); poe(gr, face, 0, y0);
      const K = junta(); K.poe(gRecartilho(19.8, 0.8, 36, 5), mat(0x3b4147, { roughness: 0.5 }), 0, 0, 0); K.poe(gBloco(9.4, 38.5, 7.5, 4.2, 1.8), mat(0x2a2e33, { roughness: 0.45 }), 0, 0, 3.6); K.caixa(1.8, 10.5, 0.3, M.branco, 0, 11.6, 11); return { gr, knob: K.fecha(), corpo: bor };
    }

    // ================================================================ osciloscópio de bancada de 2 canais (300 x 160 x 130 mm), modelo genérico. Origem no centro da mesa, frente para +Z
    function osciloscopio() {
      const J = junta(), cz = mat(0xdadcd7, { roughness: 0.52 }), esc = mat(0x3c4249, { roughness: 0.6 }), y0 = 90; J.bloco(300, 160, 122, cz, 0, y0, -65, 12, 4); J.bloco(306, 166, 12, esc, 0, y0, 46, 14, 3.4); J.bloco(292, 152, 6, cz, 0, y0, 55, 9, 1.4);
      J.bloco(178, 132, 4.2, M.pretoBr, -56, y0 + 4.5, 60.2, 6, 1.6); for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) J.poe(gBloco(70, 3, 0.6, 1.4, 0.2), M.fundo, s * 149.8, y0 + 44 - i * 9, -10, 0, s * Math.PI / 2, 0); J.poe(gCil(11, 7, 28), esc, s * 150, y0 + 58, -8, 0, s * Math.PI / 2, 0); }
      const al = new T.CatmullRomCurve3([[-157, 148, -8], [-157, 172, -8], [-148, 181, -8], [148, 181, -8], [157, 172, -8], [157, 148, -8]].map((p) => new T.Vector3(...p)), false, 'catmullrom', 0.12), ga = new T.TubeGeometry(al, 60, 5, 10); J.poe(ga, esc); J.poe(gBloco(150, 11, 12, 5, 1.6), M.fosco, 0, 181, -14);
      for (const x of [-120, 120]) for (const z of [-45, 38]) J.poe(gCil(9, 11, 20, 10), M.fosco, x, 0, z, -Math.PI / 2);
      for (const x of [40, 65, 100, 125]) { J.torno([[9.4, 60.6], [9.4, 63], [8.4, 64], [7, 64], [6.4, 63]], M.cromoAc, x, 41, 0, 28); J.torno([[6.4, 60], [6.4, 69.5], [5.9, 70.2], [4.8, 70.2], [4.6, 66]], M.cromo, x, 41, 0, 28); }
      return J.fecha();
    }

    // ================================================================ inversor WEG CFW500, mecânica A (75 x 189 x 150 mm): carcaça, frestas, ventilador, HMI em relevo, bornes e plug-in. LCD, teclas e serigrafia são de quem chama
    function cfw500(ZF) {
      const J = junta(), corpo = verniz(0xc9d3e5, { roughness: 0.48, clearcoat: 0.22 }), aba = mat(0xbfcadd, { roughness: 0.6 }), esc = mat(0xa3afc6, { roughness: 0.55 }), fd = mat(0x252c39, { roughness: 0.9 }), mar = verniz(0x1d2b5c, { roughness: 0.36, clearcoat: 0.5 });
      J.bloco(66, 189, 6.5, aba, 0, 0, 0, 2.5, 0.8); J.bloco(18, 9.5, 5, mat(0xd7deea, { roughness: 0.5 }), 0, 88.6, 6, 1.5, 0.7); J.caixa(13, 2, 0.4, M.branco, 0, 90.6, 10.8);
      // carcaça em duas partes, com a junta entre a base e a tampa da frente
      J.bloco(75, 165, 100, corpo, 0, 0, 6, 3.5, 0.5); J.bloco(73.6, 163.6, 2, esc, 0, 0, 105.4, 3, 0.2); J.bloco(75, 165, ZF - 107, corpo, 0, 0, 107, 4.5, 2.2);
      for (const s of [-1, 1]) for (let i = 0; i < 15; i++) J.poe(gBloco(74, 2.5, 0.5, 1.2, 0.1), fd, s * 37.4, 70 - i * 5.4, 57, 0, s * Math.PI / 2, 0); for (let i = 0; i < 13; i++) J.poe(gBloco(3.4, 100, 0.5, 1.6, 0.1), fd, -31.8 + i * 5.3, 82.4, 60, -Math.PI / 2);
      for (let i = 0; i < 13; i++) J.poe(gBloco(3.6, 7, 0.4, 0.8, 0.1), fd, -31.8 + i * 5.3, 75.2, ZF - 0.25);                                                               // grade da frente
      J.poe(gCil(23, 0.6, 40), fd, 0, -82.4, 56, Math.PI / 2); J.poe(gCil(8, 1.4, 24), esc, 0, -82.4, 56, Math.PI / 2); for (let i = 0; i < 5; i++) J.poe(gCaixa(1.6, 44, 1.2), esc, 0, -82.5, 56, Math.PI / 2, 0, i * Math.PI / 5); for (const r of [14, 20]) J.poe(gTorno([[r, 0], [r + 1.2, 0], [r + 1.2, 1.2], [r, 1.2]], 36), esc, 0, -82.4, 56, Math.PI / 2);   // ventilador (embaixo)
      J.bloco(67.6, 91.2, 3.2, mar, 0, 23.2, ZF - 1.6, 5, 1);                                                                                                                 // moldura da HMI
      J.poe(gCaixa(3, 14, 0.5), esc, -20, -80.5, ZF - 0.3); J.poe(gCaixa(3, 14, 0.5), esc, 20, -80.5, ZF - 0.3);
      // embaixo: bornes de potência (R S T · U V W), aterramento e os bornes do plug-in CFW500-IOS
      J.bloco(63, 9, 26, mat(0x8f9bb1, { roughness: 0.6 }), 0, -85.4, 66, 1, 0.4); for (let i = 0; i < 6; i++) { J.poco(7, 6.6, -26 + i * 10.4, -85.6, 92); } J.poe(gCil(3.6, 2.4, 6), M.zinco, 26, -91, 7); J.poe(gCil(3.6, 2.4, 6), M.zinco, -26, -91, 7);
      J.bloco(58, 8.6, 20, mat(0x2f7d46, { roughness: 0.5 }), 0, -85, 112, 0.8, 0.3); for (let i = 0; i < 8; i++) { J.cil(2, 0.3, M.fundo, -24.5 + i * 7, -83.4, 131.9, 14); J.cil(1.6, 0.4, M.zinco, -24.5 + i * 7, -83.4, 132, 12); J.caixa(3.6, 2.2, 0.3, M.fundo, -24.5 + i * 7, -87.2, 131.9); }
      return J.fecha();
    }

    // ================================================================ conjunto do motor: base usinada, acoplamento elástico e mancal
    /** acoplamento de garras: dois cubos de alumínio e o elemento elástico. Eixo em X, centro na origem (metros já na escala da bancada). */
    function acoplamento(r = 23, L = 42) {
      const J = junta(), meia = Math.PI / 2, lar = mat(0xd9531e, { roughness: 0.55 }); for (const s of [-1, 1]) { J.poe(gTorno([[10.8, 0], [r * 0.82, 0], [r, 1.4], [r, L * 0.3], [r * 0.98, L * 0.33], [10.8, L * 0.33]], 40), M.alu, s < 0 ? -L / 2 : L / 2, 0, 0, 0, s * -meia + (s < 0 ? 0 : 0), 0); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + (s < 0 ? 0 : Math.PI / 3); J.poe(gBloco(L * 0.3, r * 0.62, r * 0.46, 1.4, 0.8), M.alu, s * L * 0.03, -Math.sin(a) * r * 0.58, Math.cos(a) * r * 0.58, a, 0, 0); } J.poe(gCil(2.6, 0.5, 6), M.fundo, s * L * 0.34, 0, r - 0.4); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; J.poe(gBloco(L * 0.26, 5, r * 0.5, 1.6, 1), lar, 0, -Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5, a, 0, 0); } J.poe(gCil(r * 0.55, L * 0.24, 24), lar, -L * 0.12, 0, 0, 0, meia, 0); return J.fecha();
    }
    /** mancal de pé com rolamento: altura do eixo H (mm), eixo em X */
    function mancal(H, larg = 24) {
      const J = junta(), fe = verniz(0x3d4349, { roughness: 0.6, metalness: 0.3, clearcoat: 0.15 }), s = new T.Shape(); const a = 24; s.moveTo(-46, 0); s.lineTo(46, 0); s.lineTo(46, 9); s.lineTo(24, 12); s.lineTo(17, 26); s.lineTo(17, H - 18); s.lineTo(a, H); s.absarc(0, H, a, 0, Math.PI, false); s.lineTo(-17, H - 18); s.lineTo(-17, 26); s.lineTo(-24, 12); s.lineTo(-46, 9); s.closePath();
      const q = new T.ExtrudeGeometry(s, { depth: larg - 3, bevelEnabled: true, bevelSize: 1.4, bevelOffset: -1.4, bevelThickness: 1.5, bevelSegments: 2, curveSegments: 20 }); q.translate(0, 0, -(larg - 3) / 2); J.poe(q, fe, 0, 0, 0, 0, Math.PI / 2, 0);
      for (const sx of [-1, 1]) { J.poe(gTorno([[11, 0], [16.5, 0], [16.5, 1.4], [15.6, 2], [11, 2]], 32), M.zinco, sx * larg / 2, H, 0, 0, sx * Math.PI / 2, 0); J.poe(gCil(4.6, 4.4, 6), M.zinco, 0, 9, sx * 36, -Math.PI / 2); } J.poe(gCil(2.4, 5, 6), M.latao, 0, H + 23, 0, -Math.PI / 2); return J.fecha();
    }
    /** pinça do freio de disco: dois lados e as pastilhas. Centro da pinça na origem, disco no plano YZ */
    function pinca() { const J = junta(), vm = verniz(0x8f1d1d, { roughness: 0.45, metalness: 0.2 }); for (const s of [-1, 1]) { J.poe(gBloco(46, 44, 13, 8, 2), vm, s * 9, 0, 0, 0, s * Math.PI / 2, 0); J.poe(gCil(11, 3, 28), M.zinco, s * 22, -2, 0, 0, s * Math.PI / 2, 0); J.poe(gCaixa(34, 22, 2.4), M.fosco, s * 7, -14, 0, 0, s * -Math.PI / 2, 0); } J.poe(gBloco(20, 46, 9, 3, 1.2), vm, 0, 21, 0, -Math.PI / 2, 0, 0); for (const z of [-14, 14]) J.poe(gCil(4.4, 4, 6), M.zinco, 0, 29.6, z, -Math.PI / 2); return J.fecha(); }

    return { M, verniz, junta, etiqueta, poe, placa, borneEm, gPlugue, aro22, tecla22, manopla22, cogumelo, placaEmerg, lente22, seccionadora, lampada10, disjuntor, contatora, fonte, knob, visorGerador, bascula, multimetro, osciloscopio, cfw500, acoplamento, mancal, pinca, gBloco, gCaixa, gCil, gTorno, gPerfil, gRecartilho, trilhoDIN, forma };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
