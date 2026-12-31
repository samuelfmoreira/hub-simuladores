/* Laboratório de Acionamentos - leitor dos cenários com a luz já calculada (fábrica e sala). A luz e a sombra foram feitas por traçado de raios em tools/cenario;
 * aqui só se soma o brilho do metal, com um reflexo do próprio lugar. Por isso fica realista e pesa pouco: poucos desenhos e nenhuma luz para calcular. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, DADOS = SIM.CENARIOS = SIM.CENARIOS || {};
  const VS = `attribute vec4 cor; attribute vec4 esp; varying vec4 vC; varying vec4 vE; varying vec3 vN; varying vec3 vP;
#ifdef COM_MAPA
attribute vec2 uvq; uniform vec4 uvb; varying vec2 vU;
#endif
#include <fog_pars_vertex>
void main() { vC = vec4(cor.rgb * cor.rgb * 4.0, cor.a); vE = vec4(esp.rgb * esp.rgb, esp.a); vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vP = cameraPosition - w.xyz;
#ifdef COM_MAPA
vU = uvb.xy + uvq * uvb.zw;
#endif
vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, FS = `varying vec4 vC; varying vec4 vE; varying vec3 vN; varying vec3 vP; uniform sampler2D env; uniform float brilho; uniform float luz;
#ifdef COM_MAPA
uniform sampler2D mapa; varying vec2 vU;
#endif
#include <common>
#include <fog_pars_fragment>
void main() { vec3 c = vC.rgb; float a = vC.a;
#ifdef COM_MAPA
vec4 t = texture2D(mapa, vU); c *= t.rgb; a *= t.a;
#ifdef CORTE
a = min(1.0, a * 1.25); if (a < 0.03) discard;
#endif
#endif
if (vE.a < 0.72 || vE.r > 0.2) { vec3 n = normalize(vN), v = normalize(vP), r = reflect(-v, n); float g = 1.0 - max(dot(n, v), 0.0), g2 = g * g, f = g2 * g2 * g * (1.0 - vE.a) * 0.6; vec2 q = vec2(atan(r.z, -r.x) * 0.15915494, 1.0 - acos(clamp(r.y, -1.0, 1.0)) * 0.31830989); q.x = fract(q.x + 1.0); vec3 e = textureLod(env, q, vE.a * 6.0).rgb; e = e * e * 4.0; c += e * (vE.rgb + (vec3(1.0) - vE.rgb) * f) * brilho; } else c += vE.rgb * 0.35;
gl_FragColor = vec4(c * luz, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
  const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  /** desfaz as diferenças entre vizinhos, plano por plano (é o que faz o arquivo encolher) */
  const abre = (S, o, n, k, w) => { const r = new Uint8Array(n * k * w); let z = o; for (let d = 0; d < k; d++) for (let e = 0; e < w; e++) { let a = 0; for (let i = 0; i < n; i++) { a = (a + S[z++]) & 255; r[(i * k + d) * w + e] = a; } } return r; };
  /** monta o cenário. Devolve { grupo, partes: { nome: Group }, pronto: Promise } */
  SIM.cenario = function (T, nome, op = {}) {
    const R = new T.Group(), partes = {}, D = DADOS[nome], brilho = { value: op.brilho === undefined ? 1 : op.brilho }, luz = { value: op.luz || 1 }; if (!D) return { grupo: R, partes, pronto: Promise.resolve(false), brilho, luz, ambiente: () => null };
    const u8 = typeof D === 'string' ? b64(D) : D; DADOS[nome] = u8; const nc = new DataView(u8.buffer, u8.byteOffset).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + nc))), S = SIM.infla(u8.subarray(4 + nc, 4 + nc + cab.geo[0])), b0 = 4 + nc + cab.geo[0];
    const vazio = new T.DataTexture(new Uint8Array([140, 142, 144, 255]), 1, 1); vazio.needsUpdate = true; const env = { value: vazio }, tx = cab.imgs.map(() => ({ value: vazio })), esp = [];
    cab.imgs.forEach((im, i) => { const url = URL.createObjectURL(new Blob([u8.subarray(b0 + im.o, b0 + im.o + im.n)], { type: im.t === 'png' ? 'image/png' : 'image/jpeg' })), img = new Image(); esp.push(new Promise((ok) => { img.onload = () => { const t = new T.Texture(img); if (im.env) { t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; env.value = t; } else { t.colorSpace = T.SRGBColorSpace; t.anisotropy = op.aniso || 4; if (im.rep) t.wrapS = t.wrapT = T.RepeatWrapping; tx[i].value = t; } t.needsUpdate = true; URL.revokeObjectURL(url); ok(); }; img.onerror = () => ok(); img.src = url; })); });
    const mats = new Map(); for (const m of cab.malhas) { const ge = new T.BufferGeometry(), P = new Uint16Array(abre(S, m.p, m.nv, 3, 2).buffer), pos = new Float32Array(m.nv * 3); for (let i = 0; i < pos.length; i++) { const d = i % 3; pos[i] = m.mn[d] + P[i] / 65535 * (m.mx[d] - m.mn[d]); }
      ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('normal', new T.BufferAttribute(new Int8Array(abre(S, m.n, m.nv, 3, 1).buffer), 3, true)); ge.setAttribute('cor', new T.BufferAttribute(abre(S, m.c, m.nv, 4, 1), 4, true)); ge.setAttribute('esp', new T.BufferAttribute(abre(S, m.s, m.nv, 4, 1), 4, true)); if (m.u >= 0) ge.setAttribute('uvq', new T.BufferAttribute(new Uint16Array(abre(S, m.u, m.nv, 2, 2).buffer), 2, true));
      const dx = new Int32Array(abre(S, m.i, m.ni, 1, 4).buffer), ix = m.nv > 65535 ? new Uint32Array(m.ni) : new Uint16Array(m.ni); let a = 0; for (let i = 0; i < m.ni; i++) { a += dx[i]; ix[i] = a; } 
      const def = {}; if (m.im >= 0) def.COM_MAPA = 1; if (m.tp === 'c') def.CORTE = 1; const mt = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: def, uniforms: Object.assign({ env, brilho, luz, uvb: { value: new T.Vector4(m.um[0], m.um[1], m.ux[0] - m.um[0], m.ux[1] - m.um[1]) } }, m.im >= 0 ? { mapa: tx[m.im] } : {}, T.UniformsUtils.clone(T.UniformsLib.fog)), fog: !!op.nevoa, transparent: m.tp !== 'o', depthWrite: m.tp === 'o', side: m.tp === 'o' ? T.FrontSide : T.DoubleSide }); void mats;
      const pai = partes[m.parte] || (partes[m.parte] = new T.Group()), poe = (I) => { const g2 = new T.BufferGeometry(); for (const k in ge.attributes) g2.setAttribute(k, ge.attributes[k]); g2.setIndex(new T.BufferAttribute(I, 1)); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < I.length; i++) for (let d = 0; d < 3; d++) { const v = pos[I[i] * 3 + d]; if (v < mn[d]) mn[d] = v; if (v > mx[d]) mx[d] = v; } g2.boundingBox = new T.Box3(new T.Vector3(...mn), new T.Vector3(...mx)); g2.boundingSphere = g2.boundingBox.getBoundingSphere(new T.Sphere()); const o = new T.Mesh(g2, mt); o.name = nome + ':' + m.parte; if (m.tp !== 'o') o.renderOrder = m.tp === 'c' ? 1 : 2; pai.add(o); };
      // malha grande vira blocos: o que está fora da tela não é desenhado
      const cel = op.celula || 0; if (!cel || m.ni < 60000) poe(ix); else { const B = new Map(); for (let i = 0; i < m.ni; i += 3) { const k = [0, 2].map((d) => Math.floor((pos[ix[i] * 3 + d] + pos[ix[i + 1] * 3 + d] + pos[ix[i + 2] * 3 + d]) / 3 / cel)).join(); (B.get(k) || B.set(k, []).get(k)).push(i); } let resto = []; const faz = (L) => { const I = new ix.constructor(L.length * 3); L.forEach((q, j) => { I[j * 3] = ix[q]; I[j * 3 + 1] = ix[q + 1]; I[j * 3 + 2] = ix[q + 2]; }); poe(I); }; for (const L of B.values()) if (L.length < 1500) resto = resto.concat(L); else faz(L); if (resto.length) faz(resto); } }
    for (const k in partes) R.add(partes[k]); /** o próprio lugar como reflexo dos aparelhos: devolve o mapa pronto para scene.environment */
    const ambiente = (renderer, k = 1) => { const im = env.value.image; if (!im || !im.width || im.width < 8) return null; const c = document.createElement('canvas'), w = c.width = 256, h = c.height = 128, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const p = x.getImageData(0, 0, w, h).data, F = new Float32Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (j * w + i) * 4, b = ((h - 1 - j) * w + i) * 4; for (let d = 0; d < 3; d++) { let v = p[a + d] / 255; v = v * v * 4; if (v > 2) v *= 2.4; F[b + d] = v * k; } F[b + 3] = 1; } const t = new T.DataTexture(F, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; const pm = new T.PMREMGenerator(renderer), r = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); return r; };
    return { grupo: R, partes, ambiente, pronto: Promise.all(esp).then(() => true), brilho, luz, env };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
