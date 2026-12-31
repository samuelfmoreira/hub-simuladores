/* Laboratório de Acionamentos - "imagem de cinema" da bancada 3D (versão 1.12): a cena é desenhada em alta faixa dinâmica e passa por
 * sombra de contato calculada na tela (os aparelhos e os cabos escurecem o que está encostado neles), brilho em volta do que emite luz (LEDs,
 * sinaleiros, tela dos instrumentos), vinheta e a mesma curva de tons de antes. Também cuida dos efeitos: faísca e clarão quando um contato abre
 * com carga ou quando a proteção desarma, fumaça, e a luz dos sinaleiros acesos batendo na placa em volta.
 * Tudo é opcional: sem WebGL 2, na realidade virtual ou em computador lento a bancada volta para o desenho direto, igual à versão 1.11. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FS_CLARO = 'uniform sampler2D t; varying vec2 vUv; void main() { vec3 c = min(texture2D(t, vUv).rgb, vec3(14.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.25, 2.3, l), 1.0); }';
  const FS_BORRA = 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main() { vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }';
  const FS_AO = `uniform sampler2D tD; uniform mat4 pI; uniform vec2 px; uniform float foco, raio; varying vec2 vUv;
    vec3 pos(vec2 u) { float d = texture2D(tD, u).x; vec4 v = pI * vec4(u * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
    void main() { float d0 = texture2D(tD, vUv).x; if (d0 > 0.9999) { gl_FragColor = vec4(1.0); return; } vec3 p = pos(vUv), n = normalize(cross(dFdx(p), dFdy(p)));
      float ru = raio * foco / max(0.05, -p.z) * 0.5, a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, o = 0.0;
      for (int i = 0; i < 10; i++) { float fi = float(i), a = a0 + fi * 2.39996, r = ru * sqrt((fi + 0.5) / 10.0); vec2 u = vUv + vec2(cos(a) * px.y / px.x, sin(a)) * r; vec3 v = pos(u) - p; float l = length(v); o += max(0.0, dot(n, v) / (l + 1e-5) - 0.2) * (1.0 - smoothstep(raio, raio * 2.2, l)); }
      gl_FragColor = vec4(vec3(clamp(1.0 - o / 10.0 * 1.9, 0.0, 1.0)), 1.0); }`;
  const FS_FIM = `uniform sampler2D tC, tA, b1, b2, b3; uniform vec2 pa; uniform float fb, fa; varying vec2 vUv;
    void main() { vec3 c = texture2D(tC, vUv).rgb; float a = (texture2D(tA, vUv).x * 2.0 + texture2D(tA, vUv + vec2(pa.x, pa.y)).x + texture2D(tA, vUv - vec2(pa.x, pa.y)).x + texture2D(tA, vUv + vec2(pa.x, -pa.y)).x + texture2D(tA, vUv + vec2(-pa.x, pa.y)).x) / 6.0;
      c *= mix(1.0, a, fa); c += (texture2D(b1, vUv).rgb * 0.5 + texture2D(b2, vUv).rgb * 0.34 + texture2D(b3, vUv).rgb * 0.26) * fb; vec2 q = vUv - 0.5; c *= 1.0 - 0.24 * pow(min(1.0, length(q) * 1.32), 2.6);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  SIM.criaCinema = function (T, renderer, scene, cam) {
    if (!renderer.capabilities.isWebGL2) return null;
    const V2 = T.Vector2, V3 = T.Vector3, tam = new V2(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), cq = new T.Scene(); cq.add(quad); quad.frustumCulled = false;
    const sm = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: true });
    let rtC, rtA, B = [], ok = true, W = 0, H = 0, temProf = true;
    const mClaro = sm(FS_CLARO, { t: { value: null } }), mBorra = sm(FS_BORRA, { t: { value: null }, d: { value: new V2() } }), mAO = sm(FS_AO, { tD: { value: null }, pI: { value: new T.Matrix4() }, px: { value: new V2() }, foco: { value: 1 }, raio: { value: 0.035 } }); mAO.extensions = { derivatives: true };
    const mFim = sm(FS_FIM, { tC: { value: null }, tA: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, pa: { value: new V2() }, fb: { value: 0.85 }, fa: { value: 0.85 } });
    const branco = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); branco.needsUpdate = true;
    const alvo = (w, h, o) => new T.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), Object.assign({ type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, o));
    function monta(w, h) {
      for (const r of [rtC, rtA].concat(B.flat())) if (r) r.dispose(); W = w; H = h;
      rtC = alvo(w, h, { samples: 4, depthBuffer: true }); if (temProf) { rtC.depthTexture = new T.DepthTexture(w, h); rtC.depthTexture.type = T.UnsignedIntType; }
      rtA = alvo(w >> 1, h >> 1, { type: T.UnsignedByteType }); B = [2, 4, 8].map((k) => [alvo(Math.round(w / k), Math.round(h / k)), alvo(Math.round(w / k), Math.round(h / k))]);
    }
    const passa = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(cq, oc); };

    // ---------------------------------------------------------------- partículas: faíscas (somam luz) e fumaça (encobre)
    const NP = 420, pos = new Float32Array(NP * 3), cor = new Float32Array(NP * 3), tm = new Float32Array(NP), P = Array.from({ length: NP }, () => ({ v: new V3(), t: 0, T: 1, c: [1, 1, 1], g: 1 })); let iP = 0;
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pos, 3)); gp.setAttribute('color', new T.BufferAttribute(cor, 3)); gp.setAttribute('tam', new T.BufferAttribute(tm, 1));
    const mp = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, vertexShader: 'attribute float tam; varying vec3 vC; void main() { vC = color; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = tam * projectionMatrix[1][1] / max(0.05, -m.z) * 600.0; }', fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * smoothstep(0.5, 0.05, d), 1.0); }', vertexColors: true });
    const pts = new T.Points(gp, mp); pts.frustumCulled = false; pts.renderOrder = 9; pts.raycast = () => {}; scene.add(pts);
    const fTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const FU = Array.from({ length: 14 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: fTex, color: 0x3b3d40, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.raycast = () => {}; s.renderOrder = 8; scene.add(s); return { s, t: 0, T: 1, v: new V3() }; }); let iF = 0;
    const CL = [0, 1].map(() => { const l = new T.PointLight(0xbfd8ff, 0, 1.6, 2); scene.add(l); return { l, t: 0, T: 0.1, i: 0 }; }); let iC = 0;
    /** faísca em p (mundo). f = força de 0 a 1 (quanto maior, mais partículas, clarão e fumaça). cor: [r, g, b] acima de 1 brilha */
    function faisca(p, f = 0.5, c = [3.2, 4.2, 9]) {
      const n = Math.round(10 + f * 110); for (let k = 0; k < n; k++) { const q = P[iP], i = iP * 3; iP = (iP + 1) % NP; const a = Math.random() * 6.283, e = Math.random() * 1.4 - 0.3, v = (0.25 + Math.random() * 1.5) * (0.4 + f); q.v.set(Math.cos(a) * Math.cos(e) * v * 0.7, Math.sin(e) * v * 0.7 + 0.2, Math.abs(Math.sin(a) * Math.cos(e)) * v + 0.15); q.T = q.t = 0.18 + Math.random() * (0.25 + f * 0.7); q.g = Math.random() < 0.7 ? 1 : 0.3; const am = Math.random() < 0.55; q.c = am ? [9, 5.2, 1.4] : c; q.s = 0.0026 + Math.random() * 0.0034 * (0.6 + f); pos[i] = p.x; pos[i + 1] = p.y; pos[i + 2] = p.z; }
      const L = CL[iC]; iC = (iC + 1) % CL.length; L.l.position.copy(p); L.l.position.z += 0.05; L.t = L.T = 0.07 + f * 0.16; L.i = 1.5 + f * 9; L.l.color.setRGB(c[0] / 9 + 0.35, c[1] / 9 + 0.4, 1);
      if (f > 0.55) for (let k = 0; k < Math.round(f * 7); k++) { const u = FU[iF]; iF = (iF + 1) % FU.length; u.s.position.copy(p); u.s.position.x += (Math.random() - 0.5) * 0.03; u.v.set((Math.random() - 0.5) * 0.03, 0.09 + Math.random() * 0.08, 0.02 + Math.random() * 0.03); u.T = u.t = 1.4 + Math.random() * 1.4; u.e = 0.03 + Math.random() * 0.03; u.s.visible = true; }
    }
    // ---------------------------------------------------------------- luz dos sinaleiros acesos: quatro pontos de luz que vão para os mais fortes
    const LS = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xffffff, 0, 0.55, 2); scene.add(l); return l; }), tp = new V3();
    function luzes(L) { L.sort((a, b) => b.i - a.i); LS.forEach((l, k) => { const q = L[k]; if (!q) { l.intensity *= 0.6; return; } q.o.getWorldPosition(tp); tp.z += 0.035; l.position.copy(tp); l.color.setHex(q.cor); l.intensity += (q.i - l.intensity) * 0.35; }); }
    function anda(dt) {
      for (let k = 0; k < NP; k++) { const q = P[k], i = k * 3; if (q.t <= 0) { tm[k] = 0; continue; } q.t -= dt; q.v.y -= 2.6 * q.g * dt; q.v.multiplyScalar(1 - 1.8 * dt); pos[i] += q.v.x * dt; pos[i + 1] += q.v.y * dt; pos[i + 2] += q.v.z * dt; const f = Math.max(0, q.t / q.T); cor[i] = q.c[0] * f; cor[i + 1] = q.c[1] * f * f; cor[i + 2] = q.c[2] * f * f * f; tm[k] = q.s * (0.5 + f); }
      gp.attributes.position.needsUpdate = gp.attributes.color.needsUpdate = gp.attributes.tam.needsUpdate = true;
      for (const u of FU) { if (u.t <= 0) { u.s.visible = false; continue; } u.t -= dt; const f = 1 - u.t / u.T; u.s.position.addScaledVector(u.v, dt); u.s.scale.setScalar(u.e + f * 0.11); u.s.material.opacity = 0.42 * Math.sin(Math.min(1, f * 1.15) * Math.PI) ** 0.8; }
      for (const L of CL) { if (L.t > 0) { L.t -= dt; L.l.intensity = L.i * Math.max(0, L.t / L.T) ** 1.5 * (0.6 + 0.4 * Math.random()); } else L.l.intensity = 0; }
    }

    // ---------------------------------------------------------------- desenho
    const api = { on: true, sombra: true, faisca, luzes, anda, lento: 0, falhou: false,
      render() {
        renderer.getDrawingBufferSize(tam); const w = tam.x, h = tam.y; if (w < 8 || h < 8) return renderer.render(scene, cam); if (w !== W || h !== H) monta(w, h);
        try {
          renderer.setRenderTarget(rtC); renderer.render(scene, cam);
          mClaro.uniforms.t.value = rtC.texture; passa(mClaro, B[0][1]); let src = B[0][1];
          for (const [a, b] of B) { mBorra.uniforms.t.value = src.texture; mBorra.uniforms.d.value.set(1 / a.width, 0); passa(mBorra, a); mBorra.uniforms.t.value = a.texture; mBorra.uniforms.d.value.set(0, 1 / a.height); passa(mBorra, b); src = b; }
          const ao = api.sombra && temProf; if (ao) { mAO.uniforms.tD.value = rtC.depthTexture; mAO.uniforms.pI.value.copy(cam.projectionMatrixInverse); mAO.uniforms.px.value.set(1 / rtA.width, 1 / rtA.height); mAO.uniforms.foco.value = cam.projectionMatrix.elements[5]; passa(mAO, rtA); }
          const u = mFim.uniforms; u.tC.value = rtC.texture; u.tA.value = ao ? rtA.texture : branco; u.pa.value.set(1.5 / rtA.width, 1.5 / rtA.height); u.b1.value = B[0][1].texture; u.b2.value = B[1][1].texture; u.b3.value = B[2][1].texture; passa(mFim, null);
        } catch (e) { api.falhou = true; api.on = false; renderer.setRenderTarget(null); renderer.render(scene, cam); }
      },
      /** confere se a placa de vídeo aceita ler a profundidade de um alvo com suavização; se não aceitar, segue sem a sombra de contato */
      testa() { const gl = renderer.getContext(); monta(64, 64); renderer.setRenderTarget(rtC); renderer.clear(); const e1 = gl.getError(); renderer.setRenderTarget(null); if (e1 !== gl.NO_ERROR || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { temProf = false; } W = 0; return temProf; },
    };
    try { api.testa(); } catch (e) { temProf = false; W = 0; }
    return api;
  };
  /** o que emite luz fica acima do branco do papel: é isso que o brilho em volta usa para separar LED aceso de placa clara */
  SIM.cinemaPrepara = (T) => { if (T.ShaderChunk._cine) return; T.ShaderChunk._cine = 1; T.ShaderChunk.emissivemap_fragment += '\ntotalEmissiveRadiance *= 2.4;'; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
