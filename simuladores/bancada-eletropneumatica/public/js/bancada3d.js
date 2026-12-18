// A bancada didática de eletropneumática em 3D, em escala real: carrinho com placa perfilada de alumínio, quadro de
// módulos elétricos, compressor de parafuso com reservatório, Lubrefil, distribuidor e a estação de processo.
// A placa começa limpa: cada componente é um ITEM que sai do armário, pode ser arrastado, girado e guardado de volta.
// Os tubos e cabos seguem a ligação do aluno, acompanham as peças e podem ser puxados pela alça para tomar outra forma.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { criarKit } from './kit3d.js';
import { criarPecas, AZUL_FESTO } from './pecas3d.js';
import { criarEletrica } from './eletrica3d.js';
import { criarRender } from './render3d.js';

const Y0 = 0.8;                                       // altura do tampo (placa perfilada)
const PLACA = { x: 0.775, zTras: -0.3, zFrente: 0.355 };      // área útil da placa para os componentes
const QUADRO = { x: 0.738, yBaixo: 1.0, yCima: 1.88, z: -0.316 };  // área útil do quadro vertical para os módulos elétricos
const VISTAS = {
  geral: [[-0.9, 2.0, 3.3], [-1.0, 0.85, -0.1]], bancada: [[0, 1.6, 1.55], [0, 1.02, -0.1]], processo: [[0.92, 1.22, 0.86], [0.42, 0.87, 0.17]], valvulas: [[-0.18, 1.2, 0.5], [-0.18, 0.84, -0.14]],
  eletrica: [[0, 1.5, 1.6], [0, 1.44, -0.31]], clp: [[-0.32, 1.47, 0.22], [-0.32, 1.44, -0.31]], ar: [[-0.86, 1.2, 0.52], [-0.66, 0.95, -0.14]], compressor: [[-1.75, 1.5, 2.5], [-2.15, 0.72, -0.15]],
  cima: [[0, 2.5, 0.25], [0, 0.8, 0]], placa: [[0, 1.75, 0.95], [0, 0.82, 0]],
};

// vr = null na tela do PC. Na página do celular (realidade virtual) vem { leve, pixelRatio, quadro(dt, t), ponto() }: a cena é a mesma,
// mas quem desenha (um olho de cada vez) é o vr.js, o mouse não comanda nada e os nomes em HTML ficam escondidos.
export function criarBancada3D(host, F, api, vr = null) {
  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xe9ebe6); cena.fog = new THREE.Fog(0xe9ebe6, 9, 22);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 60); camera.position.set(...VISTAS.bancada[0]);
  const R = criarRender(host, cena, camera, { exposicao: 1.05, raioAO: 0.05, forcaAO: 0.8, aoCair: () => api.imagemCaiu && api.imagemCaiu(), vr });
  const renderer = R.renderer;
  const rot = new CSS2DRenderer(); rot.domElement.className = 'p3d-labels'; host.appendChild(rot.domElement); if (vr) rot.domElement.style.display = 'none';
  const controles = new OrbitControls(camera, renderer.domElement); controles.enableDamping = true; controles.dampingFactor = 0.09; controles.target.set(...VISTAS.bancada[1]); controles.maxPolarAngle = Math.PI * 0.53; controles.minDistance = 0.12; controles.maxDistance = 9; controles.zoomSpeed = 0.9; controles.enabled = !vr;
  const ouvir = (alvo, tipo, f) => { if (!vr) alvo.addEventListener(tipo, f); };       /* de óculos, o ponteiro não mexe em nada da cena */
  let esp = null, espVolta = null;                     /* espelho do óculos: a câmera desta tela segue a cabeça de quem está de óculos */
  const raiz = new THREE.Group(); cena.add(raiz);
  const K = criarKit(raiz), PC = criarPecas(K), EL = criarEletrica(K, PC), { M, malha, caixa, caixaR, cil, tubo, perfil, plaqueta, textura, mat } = K, m = PC.m;
  K.ambiente(renderer, cena);
  // ------------------------------------------------------------------ desempenho e nitidez da cena inteira
  /** Junta num desenho só as malhas paradas que usam o mesmo material (perfis, pés, gavetas): a placa de vídeo recebe poucas dezenas de pedidos em vez de centenas. */
  function fundir(objs, pai) {
    pai.updateWorldMatrix(true, true); const inv = pai.matrixWorld.clone().invert(), lotes = new Map(), mx = new THREE.Matrix4();
    const limpo = (o, topo) => { for (let q = o; q; q = q.parent) { if (Object.keys(q.userData).length || !q.visible) return false; if (q === topo) return true; } return false; };
    for (const topo of objs) topo.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.isInstancedMesh || !limpo(o, topo) || o.renderOrder || o.matrixWorld.determinant() < 0) return; const a = o.geometry.attributes; if (!a.position || !a.normal) return;
      const k = `${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`; if (!lotes.has(k)) lotes.set(k, []); lotes.get(k).push(o); });
    for (const lista of lotes.values()) { if (lista.length < 2) continue; let n = 0; const partes = lista.map((o) => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(mx.multiplyMatrices(inv, o.matrixWorld)); n += g.attributes.position.count; return g; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0;
      for (const g of partes) { const c = g.attributes.position.count; pos.set(g.attributes.position.array.subarray(0, c * 3), i * 3); nor.set(g.attributes.normal.array.subarray(0, c * 3), i * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, c * 2), i * 2); i += c; g.dispose(); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const junto = new THREE.Mesh(G, lista[0].material); junto.castShadow = lista[0].castShadow; junto.receiveShadow = lista[0].receiveShadow; pai.add(junto); for (const o of lista) o.removeFromParent(); }
  }
  /** Peça miúda (menos de 18 mm) não faz sombra própria: a sombra dela é menor que um ponto do mapa de sombras, só custa desenho. */
  const jaVistas = new WeakSet();
  function miudas(obj) { obj.updateWorldMatrix(true, true); obj.traverse((o) => { if (!o.isMesh || jaVistas.has(o)) return; jaVistas.add(o); if (!o.castShadow) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const e = o.matrixWorld.elements; if (g.boundingSphere.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])) < 0.009) o.castShadow = false; }); }
  /** Tubo ou cabo fino visto de longe: o desenho nunca fica com menos de ~1,2 ponto de largura na tela, para não virar linha pontilhada. */
  const uPonto = { value: 0.001 };
  function fino(mt, r) { if (mt.userData.fino) { mt.userData.fino.value = r; return mt; } const uR = mt.userData.fino = { value: r };
    mt.onBeforeCompile = (sh) => { sh.uniforms.uPontoF = uPonto; sh.uniforms.uRaioF = uR; sh.vertexShader = 'uniform float uPontoF;\nuniform float uRaioF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float dF = -( modelViewMatrix * vec4( transformed, 1.0 ) ).z; transformed += normalize( objectNormal ) * max( 0.0, dF * uPontoF * 0.6 - uRaioF ); }'); };
    mt.customProgramCacheKey = () => 'fino'; return mt; }
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f8a, 0.55));
  const sol = new THREE.DirectionalLight(0xffffff, 2.1); sol.position.set(1.6, 4.2, 3.0); sol.target.position.set(-0.6, 0.6, 0); sol.castShadow = true; sol.shadow.mapSize.set(vr ? 2048 : 4096, vr ? 2048 : 4096); Object.assign(sol.shadow.camera, { left: -3.8, right: 2.2, top: 2.6, bottom: -1.6, near: 0.5, far: 12 }); sol.shadow.bias = -0.00012; sol.shadow.normalBias = 0.004; cena.add(sol, sol.target);
  const luz2 = new THREE.DirectionalLight(0xdfe8ff, 0.5); luz2.position.set(-3, 2.5, 2); cena.add(luz2);

  // ------------------------------------------------------------------ sala
  { const piso = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), M(0xffffff, { map: K.tex.piso, roughness: 0.82 })); K.tex.piso.repeat.set(16, 11); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; raiz.add(piso);
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.2), M(0xe4e6e0, { roughness: 0.9 })); parede.position.set(0, 2.1, -0.95); parede.receiveShadow = true; raiz.add(parede); caixa(24, 0.1, 0.02, M(0x8f9692, { roughness: 0.7 }), 0, 0.05, -0.94, raiz); caixa(24, 0.16, 0.006, M(0x1f5fb4, { roughness: 0.6 }), 0, 1.02, -0.947, raiz); }

  // ------------------------------------------------------------------ laboratório fechado (teto, três paredes e porta): só aparece para quem olha de dentro
  // A câmera da tela do PC olha de fora, pela frente, e por isso a sala só tinha o piso e a parede do fundo. De óculos a pessoa olha
  // para os lados, para trás e para cima. Este grupo aparece na realidade virtual e no espelho do óculos; nas vistas da tela do PC, não.
  const SALA = { x0: -4.6, x1: 3.6, z0: -0.95, z1: 5.2, y1: 3.0 }, sala = new THREE.Group(); sala.visible = !!vr; raiz.add(sala);
  { const L = SALA.x1 - SALA.x0, P = SALA.z1 - SALA.z0, cx = (SALA.x0 + SALA.x1) / 2, cz = (SALA.z0 + SALA.z1) / 2, H = SALA.y1;
    const mp = M(0xe4e6e0, { roughness: 0.9 }), mr = M(0x8f9692, { roughness: 0.7 }), mz = M(0x1f5fb4, { roughness: 0.6 });
    /* a parede da porta fica de costas para a luz principal da cena: um pouco de luz própria, para não parecer outra tinta */
    const mpF = M(0xe4e6e0, { roughness: 0.9, emissive: 0xe4e6e0, emissiveIntensity: 0.2 }), mzF = M(0x1f5fb4, { roughness: 0.6, emissive: 0x1f5fb4, emissiveIntensity: 0.25 });
    const pl = (w, h, mt, x, y, z, rx, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); sala.add(o); return o; };
    pl(P, H, mp, SALA.x0, H / 2, cz, 0, Math.PI / 2); pl(P, H, mp, SALA.x1, H / 2, cz, 0, -Math.PI / 2); pl(L, H, mpF, cx, H / 2, SALA.z1, 0, Math.PI);
    // forro modular (placas de 62,5 cm) com seis luminárias de LED embutidas
    let sd = 11; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };       /* ruído próprio: não mexe na sequência das outras texturas da cena */
    const forro = textura((g, W, Hh) => { g.fillStyle = '#eef0ec'; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 2600; i++) { const v = rn() > 0.5 ? 255 : 120; g.fillStyle = `rgba(${v},${v},${v},${rn() * 0.06})`; g.fillRect(rn() * W, rn() * Hh, 2, 2); } g.strokeStyle = '#c3c7c2'; g.lineWidth = 5; g.strokeRect(0, 0, W, Hh); }, 256, 256, [L / 0.625, P / 0.625]);
    pl(L, P, M(0xffffff, { map: forro, roughness: 0.95, emissive: 0xffffff, emissiveIntensity: 0.42 }), cx, H, cz, Math.PI / 2, 0);
    const led = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), aro = M(0xd9dcd8, { roughness: 0.5, metalness: 0.3 });
    for (const x of [cx - 2.5, cx, cx + 2.5]) for (const z of [cz - 1.5625, cz + 1.5625]) { pl(1.19, 0.565, led, x, H - 0.004, z, Math.PI / 2, 0); pl(1.25, 0.625, aro, x, H - 0.002, z, Math.PI / 2, 0); }
    // rodapé e faixa azul continuam nas três paredes novas
    caixa(0.02, 0.1, P, mr, SALA.x0 + 0.01, 0.05, cz, sala); caixa(0.02, 0.1, P, mr, SALA.x1 - 0.01, 0.05, cz, sala); caixa(L, 0.1, 0.02, mr, cx, 0.05, SALA.z1 - 0.01, sala);
    caixa(0.006, 0.16, P, mz, SALA.x0 + 0.003, 1.02, cz, sala); caixa(0.006, 0.16, P, mz, SALA.x1 - 0.003, 1.02, cz, sala); caixa(L, 0.16, 0.006, mzF, cx, 1.02, SALA.z1 - 0.003, sala);
    // porta de saída (fechada), na parede oposta à bancada
    { const px = 2.3, z = SALA.z1, folha = M(0xc9cfd2, { roughness: 0.55 }), bat = M(0x6f777b, { roughness: 0.5, metalness: 0.4 });
      caixa(0.92, 2.1, 0.045, folha, px, 1.05, z - 0.0225, sala); caixa(0.07, 2.17, 0.07, bat, px - 0.495, 1.085, z - 0.035, sala); caixa(0.07, 2.17, 0.07, bat, px + 0.495, 1.085, z - 0.035, sala); caixa(1.06, 0.07, 0.07, bat, px, 2.135, z - 0.035, sala);
      caixa(0.035, 0.16, 0.012, bat, px - 0.37, 1.05, z - 0.05, sala); caixa(0.13, 0.022, 0.022, bat, px - 0.32, 1.07, z - 0.085, sala); caixa(0.022, 0.022, 0.04, bat, px - 0.37, 1.07, z - 0.066, sala);
      plaqueta(K.rotuloTex([['SAÍDA', 0.62, 700]], 300, 90, '#127a3a', '#ffffff'), 0.3, 0.09, px, 2.27, z - 0.004, sala).rotation.y = Math.PI; }
    sala.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  }
  const naSala = (p) => p.x > SALA.x0 && p.x < SALA.x1 && p.z > SALA.z0 && p.z < SALA.z1 && p.y < SALA.y1;

  // ------------------------------------------------------------------ registro de itens, pontos de ligação e rótulos
  const pontos = {};                                   // id -> { p, d, alt, on } no mundo: onde cada tubo ou cabo encaixa
  const anim = [];                                     // funções chamadas a cada quadro com (S, dt, t)
  const itens = {};                                    // id -> item da placa (holder, peças, pegada)
  const pecas = {};                                    // id do componente -> peça 3D (para animar e focar)
  const rotulos = [], tags = {};
  function rotulo(texto, pai, x, y, z, classe = '') { const e = document.createElement('div'); e.className = 'rotulo ' + classe; e.innerHTML = texto; const o = new CSS2DObject(e); o.position.set(x, y, z); pai.add(o); rotulos.push(o); return o; }
  /** Registra (ou atualiza) no mundo os pontos de ligação de uma peça. prefixo = identificação do componente. */
  function registrar(obj, prefixo, on = true) {
    obj.updateWorldMatrix(true, false); const chaves = [];
    for (const [k, pt] of Object.entries(obj.userData.pontos || {})) { const chave = k.includes(':') ? k : `${prefixo}:${k}`; chaves.push(chave); pontos[chave] = { p: obj.localToWorld(pt.p.clone()), d: pt.d.clone().transformDirection(obj.matrixWorld), alt: pt.alt ? pt.alt.map((q) => obj.localToWorld(q.clone())) : null, on }; }
    return chaves;
  }
  /** Peça fixa (compressor, reservatório): entra na cena uma vez e não sai do lugar. */
  function fixa(obj, id, x, y, z, comTag = true) {
    obj.position.set(x, y, z); raiz.add(obj); registrar(obj, id); if (id) { pecas[id] = obj; obj.traverse((o) => { if (o.isMesh && !o.userData.acao) o.userData.comp = id; }); }
    if (comTag && id) { const b = new THREE.Box3().setFromObject(obj); tags[id] = rotulo(`<b>${id}</b><span></span>`, raiz, (b.min.x + b.max.x) / 2, b.max.y + 0.018, (b.min.z + b.max.z) / 2, 'tag'); }
    return obj;
  }
  /**
   * Item da bancada: um "holder" que o aluno arrasta. lista = [[peça, prefixo dos pontos, id para animar/focar], ...].
   * ref = posição de referência em que as peças foram construídas dentro do holder (a estação é construída no lugar padrão).
   * O item existe enquanto está na bancada: nasce quando o núcleo diz que foi montado e é desfeito quando é guardado.
   */
  function item(id, h, lista, opt = {}) {
    h.userData.item = id; h.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(h), ref = opt.ref || [0, 0], q = opt.plano === 'quadro', v = q ? 'y' : 'z';
    const it = itens[id] = { id, h, lista, ref, plano: q ? 'quadro' : 'placa', soX: !!opt.soX, y: opt.y === undefined ? Y0 : opt.y, cx: (b.min.x + b.max.x) / 2 - ref[0], cz: (b.min[v] + b.max[v]) / 2 - ref[1], hx: (b.max.x - b.min.x) / 2, hz: (b.max[v] - b.min[v]) / 2, nome: opt.nome || id, naCena: true, anim: [], tags: [], chaves: [], comps: [], est: opt.estudio || null };
    if (opt.pegada) Object.assign(it, opt.pegada);
    for (const [obj, , cid] of lista) { if (cid) { pecas[cid] = obj; it.comps.push(cid); obj.traverse((o) => { if (o.isMesh && !o.userData.acao) o.userData.comp = cid; }); } }
    if (opt.tag !== false) { const tg = opt.rotulo || id; tags[tg] = rotulo(`<b>${tg}</b><span></span>`, h, (b.min.x + b.max.x) / 2, b.max.y + 0.018, q ? b.max.z : (b.min.z + b.max.z) / 2, 'tag'); it.tags.push(tg); it.tagSel = tg; }
    raiz.add(h); for (const [obj, pre] of lista) it.chaves.push(...registrar(obj, pre));
    for (const ch of it.chaves) { const via = F.viasSet.has(ch); if (!via && !F.bornesSet.has(ch)) continue; const o = new THREE.Mesh(geoM, via ? matAr : matEl); o.userData.ponto = ch; o.renderOrder = 10; o.visible = false; gMarc.add(o); marcas[ch] = o; }
    return it;
  }
  /** Desfaz um item que saiu da bancada: peças, rótulos, marcadores e pontos de ligação. */
  function desfazer(id) {
    const it = itens[id]; if (!it) return; if (selecionado === id) selecionar(null); if (api.sumiu) api.sumiu(id);
    it.h.traverse((o) => { if (o.isCSS2DObject) { o.element.remove(); const k = rotulos.indexOf(o); if (k >= 0) rotulos.splice(k, 1); } if (o.geometry) o.geometry.dispose(); });
    raiz.remove(it.h); for (const ch of it.chaves) { delete pontos[ch]; if (marcas[ch]) { gMarc.remove(marcas[ch]); delete marcas[ch]; } }
    for (const tg of it.tags) delete tags[tg]; for (const c of it.comps) delete pecas[c]; delete itens[id];
  }

  const quarto = (r) => (((Math.round(r) % 4) + 4) % 4);
  /** Retângulos ocupados por um item numa posição (a maioria tem um só; a estação tem dois, em L): [[x mín, x máx, z mín, z máx], ...]. */
  function pegada(it, x, z, r) { const q = quarto(r); return (it.rets || [[it.cx, it.cz, it.hx, it.hz]]).map(([cx, cz, hx, hz]) => { const cxr = q === 0 ? cx : q === 1 ? cz : q === 2 ? -cx : -cz, czr = q === 0 ? cz : q === 1 ? -cx : q === 2 ? -cz : cx, wx = q % 2 ? hz : hx, wz = q % 2 ? hx : hz; return [x + cxr - wx, x + cxr + wx, z + czr - wz, z + czr + wz]; }); }
  const cruza = (A, B, f = 0.002) => A.some((a) => B.some((b) => a[0] < b[1] - f && a[1] > b[0] + f && a[2] < b[3] - f && a[3] > b[2] + f));

  let S = null, rev = -1, arrasto = null;              // arrasto: { tipo: 'item', id, x, z } ou { tipo: 'alca', k, n, d }
  // marcadores de ligação (modo "Ligar no 3D"): um por via ou borne das peças que estão na bancada
  const gMarc = new THREE.Group(), marcas = {}, geoM = new THREE.SphereGeometry(0.0045, 12, 8), ehVia = (id) => F.viasSet.has(id);
  const matAr = new THREE.MeshBasicMaterial({ color: 0x19b6ff, transparent: true, opacity: 0.85, depthTest: false }), matEl = new THREE.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.9, depthTest: false }), matSel = new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false });
  let modo = null, pendente = null, arrumando = false, selecionado = null;

  // ------------------------------------------------------------------ carrinho, placa perfilada e quadro elétrico
  const antesCenario = new Set(raiz.children);
  { const texPlaca = textura((g, W, H) => { g.fillStyle = '#d3d6d7'; g.fillRect(0, 0, W, H); for (let i = 0; i < 300; i++) { const v = K.rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},0.03)`; g.fillRect(0, K.rnd() * H, W, 1); } g.fillStyle = '#4f555a'; g.fillRect(0, H * 0.43, W, H * 0.14); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, H * 0.4, W, H * 0.03); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, H * 0.57, W, H * 0.03); }, 16, 128, [1, 14.4]);
    const tampo = malha(new THREE.BoxGeometry(1.56, 0.03, 0.72), [mat.alu, mat.alu, M(0xffffff, { map: texPlaca, metalness: 0.55, roughness: 0.45 }), mat.alu, mat.alu, mat.alu], 0, Y0 - 0.015, 0, raiz); tampo.receiveShadow = true;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { perfil(0.04, 0.04, Y0 - 0.13, 'y', sx * 0.76, 0.1 + (Y0 - 0.13) / 2, sz * 0.34, raiz); cil(0.04, 0.03, m.borr, sx * 0.76, 0.045, sz * 0.34, 'z', raiz, 20); caixa(0.05, 0.05, 0.05, m.cinza, sx * 0.76, 0.085, sz * 0.34, raiz); }
    for (const sz of [-1, 1]) { perfil(0.04, 0.04, 1.48, 'x', 0, Y0 - 0.05, sz * 0.34, raiz); perfil(0.04, 0.04, 1.48, 'x', 0, 0.2, sz * 0.34, raiz); }
    for (const sx of [-1, 1]) { perfil(0.04, 0.04, 0.64, 'z', sx * 0.76, Y0 - 0.05, 0, raiz); perfil(0.04, 0.04, 0.64, 'z', sx * 0.76, 0.2, 0, raiz); }
    // armário de componentes (gaveteiro): é daqui que as peças saem
    caixaR(0.5, 0.42, 0.6, 0.006, M(0x3f6ea5, { roughness: 0.5, metalness: 0.2 }), -0.4, 0.5, 0, raiz); for (let i = 0; i < 3; i++) { caixaR(0.48, 0.125, 0.012, 0.004, M(0xdfe2e0, { roughness: 0.5 }), -0.4, 0.365 + i * 0.135, 0.303, raiz); caixaR(0.16, 0.012, 0.014, 0.004, m.aco, -0.4, 0.39 + i * 0.135, 0.314, raiz); }
    plaqueta(K.rotuloTex([['ARMÁRIO DE COMPONENTES', 0.5, 700]], 200, 26, '#f4f4ee', '#16181a'), 0.2, 0.026, -0.4, 0.68, 0.3105, raiz);
    caixa(1.44, 0.016, 0.6, M(0x8f9692, { roughness: 0.7 }), 0, 0.228, 0, raiz);
    for (const sx of [-1, 1]) perfil(0.04, 0.04, 1.26, 'y', sx * 0.76, Y0 + 0.63, -0.34, raiz);
    for (const y of [1.02, 1.3, 1.58, 1.86]) perfil(0.03, 0.03, 1.48, 'x', 0, y, -0.335, raiz);          // três fileiras de módulos
    plaqueta(K.rotuloTex([['BANCADA DIDÁTICA DE ELETROPNEUMÁTICA', 0.42, 700], ['Ar comprimido máx. 8 bar  ·  comando 24 Vcc  ·  S7-1200', 0.26, 400]], 600, 60, '#1f5fb4', '#ffffff'), 0.6, 0.06, 0.4, 1.97, -0.318, raiz); }

  const novo = () => new THREE.Group();
  // suporte lateral com os cabos de reserva (fora do quadro, para não disputar lugar com os módulos)
  { caixaR(0.34, 0.03, 0.03, 0.004, m.cinza, 0.95, 1.5, -0.33, raiz); caixa(0.03, 0.03, 0.03, m.cinza, 0.785, 1.5, -0.33, raiz); const cores3 = [fino(m.vermelho.clone(), 0.0019), fino(M(0x1b55a8, { roughness: 0.45 }), 0.0019), fino(m.preto.clone(), 0.0019)]; for (let i = 0; i < 8; i++) { const x = 0.815 + i * 0.038, cor = cores3[i % 3]; caixa(0.004, 0.02, 0.03, m.aco, x - 0.012, 1.5, -0.305, raiz); cil(0.0042, 0.03, cor, x, 1.49, -0.31, 'y', raiz, 10); tubo([[x, 1.475, -0.31], [x, 1.38, -0.308], [x + 0.004, 1.3 - (i % 4) * 0.02, -0.305], [x + 0.01, 1.38, -0.3], [x + 0.012, 1.475, -0.298]], 0.0019, cor, raiz, 6); cil(0.0042, 0.03, cor, x + 0.012, 1.49, -0.298, 'y', raiz, 10); } }
  fundir(raiz.children.filter((c) => !antesCenario.has(c)), raiz);

  // ------------------------------------------------------------------ compressor e reservatório (no piso, fixos)
  const comp = fixa(PC.compressor(), '0P', -2.55, 0, -0.2), tanque = fixa(PC.reservatorio(), 'TQ', -1.55, 0, -0.2, false);
  anim.push((S, dt) => { comp.userData.anima(S.pn, dt); tanque.userData.anima(S.pn); });
  { comp.updateWorldMatrix(true, true); const inv = comp.matrixWorld.clone().invert(), cx = new THREE.Box3();
    for (const p of comp.userData.partes) { cx.makeEmpty(); p.traverse((o) => { if (o.isMesh) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); cx.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } });
      let toca = false; p.traverse((o) => { if (o.userData.acao) toca = true; }); if (!toca && !cx.isEmpty() && cx.min.x > -0.46 && cx.max.x < 0.46 && cx.min.z > -0.325 && cx.max.z < 0.325 && cx.min.y > 0.09 && cx.max.y < 1.16) { p.visible = false; p.userData.dentro = true; } }
    const escuro = new THREE.Mesh(new THREE.BoxGeometry(0.89, 1.072, 0.62), new THREE.MeshBasicMaterial({ color: 0x0b0c0d })); escuro.position.set(0, 0.627, 0); escuro.castShadow = true; comp.add(escuro); }     // por trás das frestas das portas continua escuro
  { const aco = M(0x7d868b, { metalness: 0.8, roughness: 0.4 }), a = pontos['0P:saida'].p, b = pontos['TQ:entrada'].p; tubo([[a.x, a.y, a.z], [a.x + 0.1, a.y, a.z], [a.x + 0.2, (a.y + b.y) / 2, (a.z + b.z) / 2], [b.x - 0.1, b.y, b.z], [b.x, b.y, b.z]], 0.013, aco, raiz, 10); }

  // ------------------------------------------------------------------ fábrica de itens: a peça 3D de cada tipo, criada quando entra na bancada
  const def = (id) => F.pn.find((c) => c.id === id) || {}, sopros = {};
  const NOME_MOD = { G1: 'Fonte 24 Vcc', CLP: 'CLP S7-1200', BOT: 'Módulo de botoeiras', REL: 'Módulo de relés', KT: 'Módulo do relé de tempo', SIN: 'Módulo de sinalização' };
  const texto = (it, f) => it.anim.push((S) => { const e = tags[it.tagSel] && tags[it.tagSel].element.lastChild, tx = f(S); if (e && e.textContent !== tx) e.textContent = tx; });
  const tipoDe = (id) => (id === 'G1' || id === '0Z' || id === '0D' || id === 'MM' ? id : F.tipoItem[id]);
  function criarItem(id) {
    const tipo = tipoDe(id), h = novo(), c = def(id), nome = c.nome || (F.tipos[tipo] && F.tipos[tipo].nome) || id; let it, p;
    switch (tipo) {
      case '0Z': p = PC.lubrefil(); h.add(p); it = item(id, h, [[p, id, id]], { nome: 'Lubrefil', estudio: 'lubrefil' }); it.anim.push((S) => p.userData.anima(S.pn)); texto(it, (S) => ` ${fmt(S.pn.rede)} bar${S.pn.registro ? '' : ' · fechado'}`); break;
      case '0D': p = PC.distribuidor(); h.add(p); it = item(id, h, [[p, id, id]], { nome: 'Bloco distribuidor', estudio: 'distribuidor' }); break;
      case 'distribuidor': p = PC.distribuidor(); h.add(p); it = item(id, h, [[p, id, id]], { nome, estudio: 'distribuidor' }); break;
      case 'MM': mm.position.set(0, 0.012, 0); mm.rotation.set(-1.05, 0.25, 0); h.add(mm); it = item(id, h, [[mm, 'MM', null]], { nome: 'Multímetro', tag: false }); it.anim.push((S) => mm.userData.anima(S)); break;
      case 'v52_sol': case 'v52_sol2': case 'v32_sol': case 'v52_pil': { p = PC.valvula({ id, tipo: c.tipo, sol: [c.sol14, c.sol12].filter(Boolean) }); h.add(p); it = item(id, h, [[p, id, id]], { nome, estudio: tipo });
        const o = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.011, 0.085); o.visible = false; h.add(o);
        it.anim.push((S, dt) => { p.userData.anima(S.pn.valv[id] || 0, S.el.energ); const q = S.pn.escapes[id] || 0; o.material.opacity += ((q > 20 ? Math.min(0.4, q / 600) : 0) - o.material.opacity) * Math.min(1, dt * 12); o.visible = o.material.opacity > 0.01; }); break; }
      case 'v32_botao': p = PC.valvula({ id, tipo: 'v32_botao', cor: c.cor || (id === '1S2' ? 'vermelho' : 'verde') }); caixaR(0.05, 0.004, 0.04, 0.002, m.cinzaCl, 0, 0.002, 0, h); caixa(0.004, 0.07, 0.03, m.cinzaCl, -0.002, 0.037, 0, h); p.position.set(0, 0.05, 0); p.rotation.z = -Math.PI / 2; h.add(p);
        it = item(id, h, [[p, id, id]], { nome, estudio: 'v32_botao' }); it.anim.push((S) => p.userData.anima(S.pn.valv[id] || 0, S.el.energ)); break;
      case 'fluxo': p = PC.fluxo({ id }); h.add(p); it = item(id, h, [[p, id, id]], { nome, estudio: 'fluxo' }); it.anim.push((S) => p.userData.anima(S.pn.fluxo[id])); texto(it, (S) => ` ${S.pn.fluxo[id]} %`); break;
      case 'escape': case 'ou': case 'e': p = PC.logica({ tipo }); h.add(p); it = item(id, h, [[p, id, id]], { nome, estudio: tipo });
        it.anim.push((S) => { const v = S.pn.vias, a = v[`${id}:1`] || 0, b = v[`${id}:${tipo === 'escape' ? '2' : '11'}`] || 0; p.userData.anima(tipo === 'escape' ? (a >= b - 0.03 ? 1 : -1) : (a > b + 0.1 ? 1 : b > a + 0.1 ? -1 : 0) * (tipo === 'e' ? -1 : 1)); }); break;
      case 'manometro': p = PC.manometro(); caixa(0.006, 0.07, 0.006, m.aco, 0, 0.035, -0.003, h); caixaR(0.03, 0.004, 0.03, 0.002, m.cinzaCl, 0, 0.002, -0.003, h); p.position.set(0, 0.085, 0); h.add(p);
        it = item(id, h, [[p, id, id]], { nome, estudio: 'manometro' }); it.anim.push((S) => p.userData.anima(S.pn.vias[`${id}:1`] || 0)); texto(it, (S) => ` ${fmt(S.pn.vias[`${id}:1`] || 0)} bar`); break;
      case 'pressostato': p = PC.pressostato(id); h.add(p); it = item(id, h, [[p, id, id]], { nome }); texto(it, (S) => { const b = S.pn.pressos[id]; return b ? ` ${fmt(b.ajuste)} bar${b.on ? ' ●' : ''}` : ''; }); break;
      case 't': p = PC.conexaoT(); h.add(p); it = item(id, h, [[p, id, id]], { nome: 'Conexão T' }); break;
      case 'silenciador': p = PC.silenciadorAvulso(); h.add(p); it = item(id, h, [[p, id, id]], { nome: 'Silenciador' }); break;
      case 'cil_da': case 'cil_sa': {                 // cilindro avulso, em dois suportes, com a caixa de bornes dos sensores
        const sens = c.sensores || []; p = PC.cilindro({ curso: c.curso, simples: tipo === 'cil_sa', sensores: sens }); p.position.set(-(c.curso + 0.07) / 2, 0.03, 0); h.add(p);
        for (const d of [0.012, c.curso + 0.055]) caixaR(0.008, 0.034, 0.05, 0.002, m.cinzaCl, p.position.x + d, 0.017, 0, h); caixaR(c.curso + 0.09, 0.004, 0.05, 0.002, m.cinzaCl, 0, 0.002, 0, h);
        const lista = [[p, id, id]]; let cx = null;
        if (sens.length) { cx = EL.caixaSensores(sens); cx.position.set(0, 0, 0.07); h.add(cx); lista.push([cx, null, null]); h.updateMatrixWorld(true);
          for (const sid of sens) { const a = p.localToWorld(p.userData.pontos[`cabo:${sid}`].p.clone()), b = cx.localToWorld(cx.userData.pontos[`cabo:${sid}`].p.clone()); tubo([[a.x, a.y, a.z], [a.x, a.y + 0.008, a.z + 0.02], [(a.x + b.x) / 2, 0.012, (a.z + b.z) / 2], [b.x, b.y, b.z - 0.015], [b.x, b.y, b.z]], 0.0013, m.borr, h, 6); } }
        it = item(id, h, lista, { nome, estudio: tipo }); it.anim.push((S) => { const q = S.pn.cil[id]; if (q) p.userData.anima(q.x, Object.fromEntries(sens.map((k) => [k, S.el.sens[k] && S.el.sens[k].saida]))); }); texto(it, (S) => (S.pn.cil[id] ? ` ${Math.round(S.pn.cil[id].x * 1000)} mm` : '')); break; }
      case 'EST': it = criarEstacao(); break;
      case 'G1': p = EL.fonte(); h.add(p); it = item(id, h, [[p, 'G1', 'G1']], { plano: 'quadro', nome: NOME_MOD.G1 }); it.anim.push((S, dt, t) => p.userData.anima(S, dt, t)); break;
      case 'CLP': p = EL.clp(); h.add(p); it = item(id, h, [[p, 'CLP', 'CLP']], { plano: 'quadro', nome: NOME_MOD.CLP, estudio: 'clp' }); it.anim.push((S, dt, t) => p.userData.anima(S, dt, t)); break;
      case 'BOT': case 'REL': case 'KT': case 'SIN': case 'botao_v': case 'botao_r': case 'chave1': case 'emerg1': case 'rele1': case 'contator': case 'lamp_v': case 'lamp_r': case 'lamp_a': case 'sirene1': { const ids = F.comps[id], cs = ids.map((i) => F.el.find((q) => q.id === i)), fam = cs[0].tipo;
        p = tipo === 'contator' ? EL.contator(ids[0]) : fam === 'rele' ? EL.reles(ids) : fam === 'temporizador' ? EL.tempo(ids[0]) : fam === 'lampada' || fam === 'sirene' ? EL.sinais(cs.map((q) => ({ id: q.id, tipo: q.tipo, cor: q.cor }))) : EL.botoeiras(cs.map((q) => ({ id: q.id, tipo: q.tipo, cor: q.cor }))); h.add(p);
        it = item(id, h, [[p, null, null]], { plano: 'quadro', nome: ids.length > 1 ? `${NOME_MOD[tipo]} (${ids[0]} a ${ids[ids.length - 1]})` : cs[0].nome, tag: tipo === 'KT', rotulo: ids[0], estudio: tipo === 'contator' ? 'contator' : fam === 'rele' ? 'rele' : null }); for (const q of ids) pecas[q] = pecas[q] || p; it.anim.push((S, dt, t) => p.userData.anima(S, dt, t));
        if (tipo === 'KT') texto(it, (S) => (S.el.kts[ids[0]] ? ` ${fmt(S.el.kts[ids[0]].ajuste)} s` : '')); break; }
      default: return null;
    }
    if (it) it.tipo = tipo; return it;
  }
  const mm = EL.multimetro();


  // ------------------------------------------------------------------ estação de processo: magazine, carimbo e rampa (construída no lugar padrão)
  const XM = 0.36, XE = 0.46, ZP = 0.215, YP = Y0 + 0.012, PH = 0.025, PL = 0.05;
  function criarEstacao() {
  const est = novo();
  const c1 = PC.cilindro({ curso: 0.1, ponta: 'empurrador', sensores: ['1B1', '1B2'] }), c2 = PC.cilindro({ curso: 0.1, ponta: 'empurrador', sensores: ['2B1', '2B2'] }), c3 = PC.cilindro({ curso: 0.05, simples: true, ponta: 'carimbo' });
  const YC = Y0 + 0.03; c1.position.set(XM - PL / 2 - c1.userData.ponta, YC, ZP); c2.position.set(XE, YC, ZP - PL / 2 - c2.userData.ponta); c2.rotation.y = -Math.PI / 2; c3.position.set(XE, YP + PH + 0.05 + c3.userData.ponta, ZP); c3.rotation.z = -Math.PI / 2; est.add(c1, c2, c3);
  const cx1 = EL.caixaSensores(['1B1', '1B2']), cx2 = EL.caixaSensores(['2B1', '2B2']); cx1.position.set(0.2, Y0, 0.325); cx2.position.set(0.65, Y0, 0.06); est.add(cx1, cx2);
  { const base = m.anod, acr = new THREE.MeshPhysicalMaterial({ color: 0xdfeef5, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }); est.updateMatrixWorld(true);
    for (const [g0, eixo] of [[c1, 'x'], [c2, 'z']]) for (const d of [0.012, 0.155]) { const p = g0.localToWorld(new THREE.Vector3(d, 0, 0)); caixaR(eixo === 'x' ? 0.008 : 0.05, 0.034, eixo === 'x' ? 0.05 : 0.008, 0.002, m.cinzaCl, p.x, Y0 + 0.017, p.z, est); }
    caixa(0.25, 0.012, 0.07, base, 0.405, Y0 + 0.006, ZP, est); for (const s of [-1, 1]) caixa(0.1, 0.02, 0.004, base, 0.385, YP + 0.01, ZP + s * 0.0275, est);
    caixa(0.06, 0.012, 0.11, base, XE, Y0 + 0.006, ZP + 0.09, est); for (const s of [-1, 1]) caixa(0.004, 0.02, 0.09, base, XE + s * 0.0275, YP + 0.01, ZP + 0.08, est); caixa(0.004, 0.03, 0.06, base, XE + 0.0275, YP + 0.015, ZP, est);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const o = caixa(0.004, 0.25, 0.012, acr, XM + sx * 0.0275, YP + 0.155, ZP + sz * 0.021, est); o.castShadow = false; const o2 = caixa(0.012, 0.25, 0.004, acr, XM + sx * 0.021, YP + 0.155, ZP + sz * 0.0275, est); o2.castShadow = false; }
    for (const sx of [-1, 1]) caixa(0.008, 0.024, 0.07, base, XM + sx * 0.031, YP + 0.045, ZP, est); caixa(0.07, 0.006, 0.07, M(0x2c2f33, { roughness: 0.5 }), XM, YP + 0.283, ZP, est);
    for (const sx of [-1, 1]) perfil(0.02, 0.02, 0.16, 'y', XE + sx * 0.045, Y0 + 0.08, ZP - 0.055, est); const yb = c3.position.y - (0.02 + 0.082) - 0.026;
    caixa(0.13, 0.012, 0.1, m.cinzaCl, XE, yb, ZP - 0.02, est); cil(0.017, 0.006, m.aco, XE, yb - 0.009, ZP, 'y', est, 6);
    const rampa = novo(); rampa.position.set(XE, YP, ZP + 0.145); rampa.rotation.x = 0.5; est.add(rampa); caixa(0.06, 0.003, 0.24, m.inox, 0, -0.0015, 0.12, rampa); for (const s of [-1, 1]) caixa(0.003, 0.02, 0.24, m.inox, s * 0.0315, 0.0085, 0.12, rampa);
    const cx = M(0x2f6fb0, { roughness: 0.55 }); for (const s of [-1, 1]) { caixa(0.004, 0.12, 0.22, cx, XE + s * 0.09, 0.6, 0.555, est); caixa(0.18, 0.12, 0.004, cx, XE, 0.6, 0.555 + s * 0.11, est); } caixa(0.18, 0.004, 0.22, cx, XE, 0.542, 0.555, est); for (const s of [-1, 1]) { caixa(0.02, 0.02, 0.09, m.cinza, XE + s * 0.07, 0.655, 0.4, est); caixa(0.02, 0.12, 0.02, m.cinza, XE + s * 0.07, 0.72, 0.37, est); }
    plaqueta(K.rotuloTex([['PEÇAS PRONTAS', 0.5, 700]], 120, 30, '#f4f4ee', '#16181a'), 0.12, 0.03, XE, 0.6, 0.6675, est);
    for (const [cg, cxs, ids] of [[c1, cx1, ['1B1', '1B2']], [c2, cx2, ['2B1', '2B2']]]) for (const id of ids) { const a = cg.localToWorld(cg.userData.pontos[`cabo:${id}`].p.clone()), b = cxs.localToWorld(cxs.userData.pontos[`cabo:${id}`].p.clone()); tubo([[a.x, a.y, a.z], [a.x, a.y + 0.01, a.z - 0.03], [(a.x + b.x) / 2, Y0 + 0.006, (a.z + b.z) / 2 - 0.03], [b.x, b.y, b.z - 0.02], [b.x, b.y, b.z]], 0.0013, m.borr, est, 6); } }
  const CORES_PECA = [M(0xc0261c, { roughness: 0.45 }), M(0x1b1c1e, { roughness: 0.5 }), M(0xc9ced2, { metalness: 0.8, roughness: 0.35 })];
  function novaPeca() { const g = novo(); const corpo = malha(K.geoR(PL - 0.002, PL - 0.002, PH, 0.003), CORES_PECA[0], 0, 0, 0, g); corpo.rotation.x = Math.PI / 2; const marca = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.012, 24), new THREE.MeshBasicMaterial({ color: 0xffffff })); marca.rotation.x = -Math.PI / 2; marca.position.y = PH / 2 + 0.0004; g.add(marca); g.userData = { corpo, marca }; est.add(g); g.visible = false; return g; }
  const cobertura = caixa(0.11, 0.003, 0.046, m.anod, XM, YP + PH + 0.0018, ZP, est);
  // a pegada da estação é a parte que fica em cima da placa, em L: o cilindro 1A com o magazine, e o 2A com o carimbo
  // (a rampa e a caixa ficam para fora da mesa)
  const it = item('EST', est, [[c1, '1A', '1A'], [c2, '2A', '2A'], [c3, '3A', '3A'], [cx1, null, null], [cx2, null, null]], { ref: [XM, ZP], soX: true, y: 0, nome: 'Estação de processo', rotulo: 'Estação de processo', pegada: { rets: [[-0.025, 0.0425, 0.185, 0.0975], [0.21, -0.165, 0.17, 0.11]] } });
  for (const [id, g, x, z] of [['1A', c1, 0.2, ZP], ['2A', c2, XE + 0.05, 0.1], ['3A', c3, XE, ZP]]) { tags[id] = rotulo(`<b>${id}</b><span></span>`, est, x, id === '3A' ? c3.position.y + 0.03 : YC + 0.05, z, 'tag'); it.tags.push(id); it.anim.push((S) => { const e = tags[id].element.lastChild, tx = ` ${Math.round(S.pn.cil[id].x * 1000)} mm`; if (e.textContent !== tx) e.textContent = tx; }); }
  const pcMag = Array.from({ length: F.magCheio }, novaPeca), pcFrente = novaPeca(), pcEst = novaPeca(), pcCai = novaPeca(), pcCaixa = Array.from({ length: F.magCheio * 2 }, novaPeca);
  const pinta = (g, i, carimbada) => { g.userData.corpo.material = CORES_PECA[((i % 3) + 3) % 3]; g.userData.marca.visible = !!carimbada; g.visible = true; };
  it.anim.push((S) => {
    const P = S.proc, dados = S.pn.cil, sens = Object.fromEntries(Object.entries(S.el.sens).map(([k, v]) => [k, v.saida]));
    c1.userData.anima(dados['1A'].x, sens); c2.userData.anima(dados['2A'].x, sens); c3.userData.anima(dados['3A'].x);
    const ja = F.magCheio - P.mag; cobertura.position.x = XM - PL / 2 - 0.055 + P.x1;
    pcMag.forEach((g, i) => { g.visible = i < P.mag; if (g.visible) { pinta(g, ja + i, false); g.position.set(XM, YP + PH / 2 + (i + 1) * PH + 0.0035, ZP); } });
    if (P.frente) { pinta(pcFrente, ja - 1, false); pcFrente.position.set(XM + P.frente.px, YP + PH / 2, ZP); } else pcFrente.visible = false;
    const iEst = ja - 1 - (P.frente ? 1 : 0);
    if (P.est) { pinta(pcEst, iEst, P.est.carimbada); pcEst.position.set(XE, YP + PH / 2, ZP + P.est.pz); } else pcEst.visible = false;
    if (P.caindo) { const k = Math.min(1, P.caindo.t / 0.8), s = k * 0.33; pinta(pcCai, iEst + (P.est ? -1 : 0), P.caindo.carimbada); pcCai.position.set(XE, YP + PH / 2 - Math.sin(0.5) * s - Math.max(0, k - 0.85) * 0.4, ZP + 0.145 + Math.cos(0.5) * s); pcCai.rotation.x = 0.5 * Math.min(1, k * 4); } else pcCai.visible = false;
    const naCaixa = P.caixa - (P.caindo ? 1 : 0);
    pcCaixa.forEach((g, i) => { g.visible = i < naCaixa; if (g.visible && !g.userData.posto) { pinta(g, i, true); g.position.set(XE - 0.05 + (i % 3) * 0.05 + ((i * 7) % 5) * 0.003, 0.557 + Math.floor(i / 6) * PH + 0.001, 0.5 + (Math.floor(i / 3) % 2) * 0.07 + ((i * 3) % 4) * 0.004); g.rotation.y = (i * 1.3) % 0.8; g.userData.posto = true; } if (!g.visible) g.userData.posto = false; });
  });
  return it;
  }


  // ------------------------------------------------------------------ pontas de prova do multímetro
  const pontas = { v: EL.pontaDeProva('vermelho'), p: EL.pontaDeProva('preto') }, gPontas = novo(); raiz.add(gPontas, pontas.v, pontas.p);
  let chavePontas = '';
  function atualizarPontas(S, forcar) {
    const ch = `${S.mm.v}|${S.mm.p}`; if (ch === chavePontas && !forcar) return; chavePontas = ch; gPontas.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gPontas.clear();
    const hm = itens.MM.h; hm.updateMatrixWorld(true);
    for (const k of ['v', 'p']) { const g = pontas[k], id = S.mm[k], pt = id && pontos[id] && pontos[id].on ? pontos[id] : null;
      if (pt) { g.position.copy(pt.p).addScaledVector(pt.d, -0.004); const dir = pt.d.clone().add(new THREE.Vector3(k === 'v' ? 0.25 : -0.25, -0.45, 0.25)).normalize(); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); }
      else { g.position.copy(hm.localToWorld(new THREE.Vector3(0.1, 0.006, k === 'v' ? 0.04 : 0.06))); g.rotation.set(0, hm.rotation.y + (k === 'v' ? 0.3 : 0.2), Math.PI / 2); }
      g.updateMatrixWorld(true); const a = g.localToWorld(g.userData.rabo.clone()), b = pontos[k === 'v' ? 'MM:V' : 'MM:COM'].p;
      const meio = a.clone().lerp(b, 0.5); meio.y = Math.max(Y0 + 0.01, Math.min(a.y, b.y) - 0.12); meio.z += 0.08;
      tubo([[a.x, a.y, a.z], [a.x + (a.x - g.position.x) * 0.6, a.y + (a.y - g.position.y) * 0.6, a.z + (a.z - g.position.z) * 0.6], [meio.x, meio.y, meio.z], [b.x, b.y - 0.02, b.z + 0.05], [b.x, b.y, b.z]], 0.0016, k === 'v' ? m.vermelho : m.preto, gPontas, 6); }
  }

  // ------------------------------------------------------------------ sincronizar com o núcleo: quem está na placa e onde
  function posicionar(it, p) { const h = it.h; if (it.plano === 'quadro') h.position.set(p[0], p[1], QUADRO.z); else if (it.soX) h.position.set(p[0] - it.ref[0], it.y, 0); else { h.position.set(p[0], it.y, p[1]); h.rotation.y = -quarto(p[2]) * Math.PI / 2; } h.updateMatrixWorld(true); it.box = new THREE.Box3(); for (const [obj, pre] of it.lista) { registrar(obj, pre, true); it.box.expandByObject(obj); } }
  /** Posição de um item: a que está sendo arrastada, a do núcleo ou, enquanto o núcleo não confirma, a vaga que o 3D escolheu. */
  const posDe = (id) => (arrasto && arrasto.tipo === 'item' && arrasto.id === id ? [arrasto.x, arrasto.z, (S.pos[id] || [0, 0, 0])[2]] : S.pos[id] || itens[id].vaga || null);
  /** Primeiro lugar livre para um item que acabou de chegar (começa pelo lugar de fábrica, se ele tiver um). */
  function vagaPara(it) {
    const p = F.posPadrao[it.id]; if (p && livre(it, p[0], p[1], 0)) return [p[0], p[1]];
    if (it.plano === 'quadro') { for (const y of [1.44, 1.16, 1.72]) for (let x = -0.72; x <= 0.72; x += 0.01) if (livre(it, x, y, 0)) return [Math.round(x * 100) / 100, y]; return null; }
    if (it.soX) { for (let x = 0.36; x >= -0.5; x -= 0.02) if (livre(it, x, p ? p[1] : 0.215, 0)) return [Math.round(x * 100) / 100, p ? p[1] : 0.215]; return null; }
    for (let z = -0.21; z <= 0.31; z += 0.02) for (let x = -0.52; x <= 0.72; x += 0.02) if (livre(it, x, z, 0)) return [Math.round(x * 100) / 100, Math.round(z * 100) / 100];
    return null;
  }
  /** Lugar livre mais perto de onde o aluno soltou a peça (x, v no plano do item). */
  const desejos = {};
  function pertoDe(it, x, v) {
    const r5 = (n) => Math.round(n * 200) / 200;
    if (it.plano === 'quadro') { const filas = [1.16, 1.44, 1.72].sort((a, b) => Math.abs(a - v) - Math.abs(b - v)); for (const y of filas) for (let d = 0; d <= 1.4; d += 0.01) for (const sx of d ? [1, -1] : [1]) if (livre(it, r5(x + sx * d), y, 0)) return [r5(x + sx * d), y]; return null; }
    if (it.soX) { for (let d = 0; d <= 0.9; d += 0.01) for (const sx of d ? [1, -1] : [1]) if (livre(it, r5(x + sx * d), 0.215, 0)) return [r5(x + sx * d), 0.215]; return null; }
    if (livre(it, r5(x), r5(v), 0)) return [r5(x), r5(v)];
    for (let r = 0.02; r <= 0.5; r += 0.02) for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10, px = r5(x + Math.cos(a) * r), pz = r5(v + Math.sin(a) * r); if (livre(it, px, pz, 0)) return [px, pz]; }
    return null;
  }
  // ------------------------------------------------------------------ miniatura 3D de cada tipo do catálogo (para a Biblioteca)
  const minis = {};
  function modeloDe(t) {
    switch (t) {
      case 'cil_da': return PC.cilindro({ curso: 0.1, sensores: ['B1', 'B2'] }); case 'cil_sa': return PC.cilindro({ curso: 0.05, simples: true });
      case 'v52_sol': return PC.valvula({ id: '', tipo: t, sol: ['M1'] }); case 'v52_sol2': return PC.valvula({ id: '', tipo: t, sol: ['M1', 'M2'] }); case 'v32_sol': return PC.valvula({ id: '', tipo: t, sol: ['M1'] }); case 'v52_pil': return PC.valvula({ id: '', tipo: t, sol: [] }); case 'v32_botao': return PC.valvula({ id: '', tipo: t, cor: 'verde' });
      case 'fluxo': return PC.fluxo({ id: '' }); case 'escape': case 'ou': case 'e': return PC.logica({ tipo: t }); case 'manometro': return PC.manometro(); case 'pressostato': return PC.pressostato('B'); case 't': return PC.conexaoT(); case 'silenciador': return PC.silenciadorAvulso(); case 'distribuidor': return PC.distribuidor();
      case 'botao_v': return EL.botoeiras([{ id: 'S', tipo: 'botao', cor: 'verde' }]); case 'botao_r': return EL.botoeiras([{ id: 'S', tipo: 'botao', cor: 'vermelho' }]); case 'chave1': return EL.botoeiras([{ id: 'S', tipo: 'chave' }]); case 'emerg1': return EL.botoeiras([{ id: 'S', tipo: 'emergencia' }]);
      case 'rele1': return EL.reles(['K']); case 'contator': return EL.contator('K'); case 'KT': return EL.tempo('KT'); case 'lamp_v': return EL.sinais([{ id: 'H', tipo: 'lampada', cor: 'verde' }]); case 'lamp_r': return EL.sinais([{ id: 'H', tipo: 'lampada', cor: 'vermelho' }]); case 'lamp_a': return EL.sinais([{ id: 'H', tipo: 'lampada', cor: 'amarelo' }]); case 'sirene1': return EL.sinais([{ id: 'H', tipo: 'sirene' }]);
      case 'CLP': return EL.clp(); case 'BOT': return EL.botoeiras([{ id: 'S0', tipo: 'emergencia' }, { id: 'S1', tipo: 'botao', cor: 'verde' }, { id: 'S2', tipo: 'botao', cor: 'vermelho' }, { id: 'S3', tipo: 'chave' }]); case 'REL': return EL.reles(['K1', 'K2', 'K3']);
      case 'SIN': return EL.sinais([{ id: 'H1', tipo: 'lampada', cor: 'verde' }, { id: 'H2', tipo: 'lampada', cor: 'vermelho' }, { id: 'H3', tipo: 'lampada', cor: 'amarelo' }, { id: 'H4', tipo: 'sirene' }]);
      default: return null;
    }
  }
  /** Desenha a peça de um tipo, sozinha, num quadro pequeno e devolve a imagem (uma vez por tipo). null = sem miniatura. */
  function miniatura(tipo) {
    if (tipo in minis) return minis[tipo]; let o = null, copia = false, sobra = false;
    try { if (tipo === 'EST') { sobra = !itens.EST; const it = itens.EST || criarItem('EST'), inv = new THREE.Matrix4(); it.h.updateMatrixWorld(true); inv.copy(it.h.matrixWorld).invert(); o = new THREE.Group(); copia = true;   // cópia rasa: mesmas geometrias e materiais
        const desce = (n) => { if (!n.visible || n.isCSS2DObject) return; if (n.isMesh) { const q = new THREE.Mesh(n.geometry, n.material); q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(inv, n.matrixWorld); o.add(q); } n.children.forEach(desce); }; it.h.children.forEach(desce); o.updateMatrixWorld(true); } else o = modeloDe(tipo); } catch (e) { o = null; } if (!o) return (minis[tipo] = null);
    const W = 264, H = 198, cm = new THREE.Scene(), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = Math.max(0.01, b.getSize(new THREE.Vector3()).length() / 2), cam = new THREE.PerspectiveCamera(28, W / H, r * 0.05, r * 30);
    cm.environment = cena.environment; cm.add(new THREE.HemisphereLight(0xffffff, 0x9aa09a, 1.1)); const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(1, 2.2, 1.6); cm.add(l, o);
    cam.position.copy(c).addScaledVector((F.tipos[tipo].plano === 'quadro' ? new THREE.Vector3(0.3, 0.22, 1) : new THREE.Vector3(0.55, 0.7, 1)).normalize(), r * 4.3); cam.lookAt(c);
    const rt = new THREE.WebGLRenderTarget(W, H), antes = renderer.getRenderTarget(), cor = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(), px = new Uint8Array(W * H * 4);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(cm, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(antes); renderer.setClearColor(cor, alfa); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), G = new Uint8Array(256); for (let i = 0; i < 256; i++) G[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4; im.data[d] = G[px[a]]; im.data[d + 1] = G[px[a + 1]]; im.data[d + 2] = G[px[a + 2]]; im.data[d + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0); if (!copia) o.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); if (sobra) desfazer('EST'); return (minis[tipo] = cv.toDataURL('image/png'));
  }
  miniatura.pronta = (t) => minis[t] || null;
  let nSinc = 0;
  /** O que a pessoa de óculos pode acionar nas peças que estão na bancada (botoeiras, chave, emergência e o acionamento manual das válvulas): um grupo por item, com o centro de cada acionamento no mundo. */
  let acoesSinc = -1, acoesLista = [];
  function acoes() {
    if (acoesSinc === nSinc) return acoesLista; acoesSinc = nSinc; acoesLista = [];
    for (const id in itens) { const it = itens[id], mapa = new Map(); if (!it.h.visible) continue; it.h.updateWorldMatrix(true, true);
      it.h.traverse((o) => { const a = o.userData.acao; if (!o.isMesh || !a || (a.cmd !== 'botao' && a.cmd !== 'chave' && a.cmd !== 'manual')) return; const k = `${a.cmd}|${a.id}|${a.lado || ''}`; if (!mapa.has(k)) mapa.set(k, { cmd: a.cmd, id: a.id, lado: a.lado || '', cx: new THREE.Box3() }); mapa.get(k).cx.expandByObject(o); });
      if (!mapa.size) continue; const cx = new THREE.Box3(); for (const [obj] of it.lista) cx.expandByObject(obj);
      acoesLista.push({ item: id, nome: it.nome, plano: it.plano, centro: cx.getCenter(new THREE.Vector3()), tam: cx.getSize(new THREE.Vector3()), acoes: [...mapa.values()].map((q) => ({ cmd: q.cmd, id: q.id, lado: q.lado, pos: q.cx.getCenter(new THREE.Vector3()) })) }); }
    return acoesLista;
  }
  function sincronizar() { nSinc++;
    const na = new Set(S.montados); for (const id of ['G1', '0Z', '0D', 'MM']) na.add(id);
    for (const id in itens) if (!na.has(id) || (itens[id].tipo !== undefined && itens[id].tipo !== tipoDe(id))) desfazer(id);     // saiu da bancada, ou o mesmo nome agora é de outro tipo de peça (abrir montagem, desfazer)
    const chegando = [];
    for (const id of na) { let it = itens[id]; if (!it) { it = criarItem(id); if (!it) continue; } if (S.pos[id]) { it.vaga = null; it.h.visible = true; posicionar(it, posDe(id)); } else chegando.push(it); }
    // quem chegou sem lugar definido (pelo armário ou pelo diagrama): o 3D acha o primeiro lugar livre e avisa o núcleo
    for (const it of chegando) { if (!it.vaga) { it.h.visible = false; const dz = desejos[it.id]; delete desejos[it.id]; let v = null; if (dz) { mira({ clientX: dz[0], clientY: dz[1] }); const q = noPlano(it); if (q) v = pertoDe(it, q[0], q[1]); } if (!v) v = vagaPara(it);
      if (!v) { api.avisar(`Não achei lugar livre para ${it.nome}. Afaste ou exclua alguma peça e tente de novo.`); api.enviar({ cmd: 'retirar', id: it.id }, true); continue; } it.vaga = [v[0], v[1], 0]; api.enviar({ cmd: 'mover', id: it.id, x: v[0], z: v[1] }, true); } it.h.visible = true; posicionar(it, it.vaga); }
    for (const id in marcas) { const pt = pontos[id]; if (pt) marcas[id].position.copy(pt.p).addScaledVector(pt.d, 0.004); }
    refazerLigacoes(); atualizarPontas(S, true); aplicarModo(); miudas(raiz); R.sombra();
  }

  // ------------------------------------------------------------------ tubos e cabos: traçado automático + a forma que o aluno deu
  const gTubos = novo(), gCabos = novo(), gFixos = novo(), gAlcas = novo(); raiz.add(gTubos, gCabos, gFixos, gAlcas);
  let verPressao = true; const tubosVivos = [];
  const COR_CABO = Object.fromEntries(Object.entries(F.coresCabo).map(([k, v]) => [k, parseInt(v[1].slice(1), 16)])), geoAlca = new THREE.SphereGeometry(0.0055, 12, 8);
  const matAlcaT = new THREE.MeshBasicMaterial({ color: 0x00c2ff, depthTest: false, transparent: true, opacity: 0.95 }), matAlcaC = new THREE.MeshBasicMaterial({ color: 0xff8a1e, depthTest: false, transparent: true, opacity: 0.95 });
  const formaDe = (k) => (arrasto && arrasto.tipo === 'alca' && arrasto.k === k ? arrasto.d : S.formas[k]);
  /** Os dois pontos do meio de um tubo ou cabo: o traçado automático (base) mais o desvio que o aluno deu puxando as alças. */
  function meios(k, tipo, base) { const f = formaDe(k), pts = base.map((b, n) => { const q = b.clone(); if (f) q.add(new THREE.Vector3(f[n * 3], f[n * 3 + 1], f[n * 3 + 2])); if (q.z > -0.4 && Math.abs(q.x) < 0.8 && q.z < 0.38) q.y = Math.max(Y0 + 0.006, q.y); return q; });
    pts.forEach((q, n) => { const o = new THREE.Mesh(geoAlca, tipo === 'tubo' ? matAlcaT : matAlcaC); o.position.copy(q); o.userData.alca = { k, tipo, n, base: base[n] }; o.renderOrder = 11; gAlcas.add(o); }); return pts; }
  const terco = (a, b, sobe, lado = 0) => [1 / 3, 2 / 3].map((u) => { const q = a.clone().lerp(b, u); q.y = Math.max(a.y, b.y) + sobe; q.z += lado; return q; });
  function refazerLigacoes() {
    for (const g of [gTubos, gCabos, gFixos, gAlcas]) { g.traverse((o) => { if (o.geometry && o.geometry !== geoAlca) o.geometry.dispose(); }); g.clear(); } tubosVivos.length = 0;
    // mangueira do reservatório ao Lubrefil e tubo do Lubrefil ao distribuidor: acompanham as duas peças
    { const c = pontos['TQ:saida'].p, e = pontos['0Z:entrada'], s = pontos['0Z:saida'], d0 = pontos['0D:entrada'], e1 = e.p.clone().addScaledVector(e.d, 0.06);
      const mg = meios('TQ:saida|0Z:entrada', 'tubo', [new THREE.Vector3(-0.95, 0.03, -0.1), new THREE.Vector3((e1.x - 0.83) / 2, Math.max(e1.y, Y0 + 0.12), (e1.z - 0.36) / 2)]);
      tubo([c.toArray(), [c.x + 0.1, c.y - 0.05, c.z], [c.x + 0.2, 0.05, c.z + 0.05], mg[0].toArray(), [-0.86, 0.06, -0.3], [-0.83, 0.5, -0.37], [-0.83, Y0 + 0.1, -0.36], mg[1].toArray(), e1.toArray(), e.p.toArray()], 0.0075, fino(M(0x16191c, { roughness: 0.7 }), 0.0075), gFixos, 10).userData.kf = 'TQ:saida|0Z:entrada';
      const s1 = s.p.clone().addScaledVector(s.d, 0.05), d1 = d0.p.clone().addScaledVector(d0.d, 0.05), mm2 = meios('0Z:saida|0D:entrada', 'tubo', terco(s1, d1, 0.015 + s1.distanceTo(d1) * 0.08));
      tubo([s.p.toArray(), s1.toArray(), mm2[0].toArray(), mm2[1].toArray(), d1.toArray(), d0.p.toArray()], 0.004, fino(M(AZUL_FESTO, { roughness: 0.35 }), 0.004), gFixos, 8).userData.kf = '0Z:saida|0D:entrada'; }
    S.tubos.forEach((t, i) => { const A = pontos[t[0]], B = pontos[t[1]]; if (!A || !B || !A.on || !B.on) return; const k = `${t[0]}|${t[1]}`;
      const a1 = A.p.clone().addScaledVector(A.d, 0.045), b1 = B.p.clone().addScaledVector(B.d, 0.045), d = a1.distanceTo(b1), ms = meios(k, 'tubo', terco(a1, b1, 0.01 + d * 0.09 + (i % 4) * 0.007, ((i % 3) - 1) * 0.008));
      const mt = fino(new THREE.MeshPhysicalMaterial({ color: AZUL_FESTO, roughness: 0.25, transparent: true, opacity: 0.92, clearcoat: 0.6 }), 0.003), pts = [A.p.toArray(), a1.toArray(), ms[0].toArray(), ms[1].toArray(), b1.toArray(), B.p.toArray()], o = tubo(pts, 0.003, mt, gTubos, 8); o.userData.lig = { tipo: 'tubo', a: t[0], b: t[1] }; Object.assign(o.userData, { k, pts, r: 0.003 }); tubosVivos.push({ mt, via: t[0] }); });
    const conta = {};
    S.fios.forEach((f, i) => { const A = pontos[f[0]], B = pontos[f[1]]; if (!A || !B || !A.on || !B.on) return; const k = `${f[0]}|${f[1]}`;
      const ca = EL.COR_BORNE(f[0]), cb = EL.COR_BORNE(f[1]), nome = (S.cores && COR_CABO[S.cores[k]] !== undefined && S.cores[k]) || (ca === 'vermelho' || cb === 'vermelho' ? 'vermelho' : ca === 'azul' || cb === 'azul' ? 'azul' : 'preto'), mt = fino(M(COR_CABO[nome], { roughness: 0.5 }), 0.0019);
      const pts = [f[0], f[1]].map((id, q) => { const P = q ? B : A, n = conta[id] = (conta[id] || 0) + 1, vagas = P.alt ? P.alt.length : 1, b0 = (P.alt ? P.alt[(n - 1) % vagas] : P.p).clone().addScaledVector(P.d, Math.floor((n - 1) / vagas) * 0.016), topo = b0.clone().addScaledVector(P.d, 0.03);
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.03, 12), mt); pl.position.copy(b0).addScaledVector(P.d, 0.015); pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.d); pl.castShadow = true; pl.userData.lig = { tipo: 'fio', a: f[0], b: f[1] }; gCabos.add(pl); return { topo, d: P.d }; });
      const a = pts[0].topo, b = pts[1].topo, a1 = a.clone().addScaledVector(pts[0].d, 0.03), b1 = b.clone().addScaledVector(pts[1].d, 0.03), d = a.distanceTo(b), qa = a.z < -0.25, qb = b.z < -0.25; let base;
      if (qa && qb) { base = [1 / 3, 2 / 3].map((u) => { const q = a1.clone().lerp(b1, u); q.y = Math.min(a1.y, b1.y) - 0.02 - d * 0.2 - (i % 5) * 0.006; q.z = Math.max(a1.z, b1.z) + 0.015 + (i % 4) * 0.007; return q; }); }       // os dois no quadro: uma barriga na frente dos módulos
      else if (qa !== qb) { const q = qa ? a1 : b1, o = qa ? b1 : a1, zf = -0.288 + (i % 4) * 0.004, p1 = new THREE.Vector3(q.x * 0.85 + o.x * 0.15, Y0 + 0.05 + (i % 5) * 0.004, zf), p2 = new THREE.Vector3(q.x * 0.3 + o.x * 0.7, Y0 + 0.022 + (i % 5) * 0.003, zf * 0.4 + o.z * 0.6); base = qa ? [p1, p2] : [p2, p1]; }  // do quadro para a placa: desce rente ao fundo e segue baixo
      else base = terco(a1, b1, 0.008 + d * 0.05);
      const ms = meios(k, 'fio', base), cam = [a.toArray(), a1.toArray(), ms[0].toArray(), ms[1].toArray(), b1.toArray(), b.toArray()], o = tubo(cam, 0.0019, mt, gCabos, 6); o.userData.lig = { tipo: 'fio', a: f[0], b: f[1] }; Object.assign(o.userData, { k, pts: cam, r: 0.0019 }); });
    gAlcas.visible = arrumando; realcarLig();
  }
  // escape de válvula com tubo ligado: sai o silenciador embutido e aparece o engate rápido
  { let revEsc = -1; anim.push((S) => { if (S.rev === revEsc) return; revEsc = S.rev; const com = new Set(S.tubos.flat()); for (const id in pecas) { const e = pecas[id] && pecas[id].userData && pecas[id].userData.escapes; if (!e) continue; for (const n in e) { const t = com.has(`${id}:${n}`); e[n].sil.visible = !t; e[n].eng.visible = t; } } }); }
  const corSem = new THREE.Color(0x8fc4ea), corCom = new THREE.Color(0x0a3fb8), corTubo = new THREE.Color(AZUL_FESTO);
  anim.push((S) => { for (const t of tubosVivos) { if (!verPressao) { t.mt.color.copy(corTubo); continue; } const p = Math.max(0, Math.min(1, (S.pn.vias[t.via] || 0) / 6)); t.mt.color.copy(corSem).lerp(corCom, p); } });

  // ------------------------------------------------------------------ realce cruzado com os diagramas: a peça e o tubo ou cabo em foco
  const gFoco = novo(), gLigFoco = novo(); raiz.add(gFoco, gLigFoco); gFoco.visible = false;
  const matFoco = new THREE.MeshBasicMaterial({ color: 0x00c2ff, transparent: true, opacity: 0.13, depthWrite: false }), matBorda = new THREE.LineBasicMaterial({ color: 0x00c2ff, transparent: true, opacity: 0.9, depthTest: false }), matLigFoco = new THREE.MeshBasicMaterial({ color: 0x00e1ff, transparent: true, opacity: 0.55, depthWrite: false });
  { const g = new THREE.BoxGeometry(1, 1, 1), c = new THREE.Mesh(g, matFoco), b = new THREE.LineSegments(new THREE.EdgesGeometry(g), matBorda); c.renderOrder = 12; b.renderOrder = 13; c.userData.alca = b.userData.alca = { nada: true }; gFoco.add(c, b); }
  let foco = null, ligFoco = null, sobAgora = { i: null, l: null };
  anim.push((S, dt, t) => { const it = foco && itens[foco]; gFoco.visible = !!(it && it.box && !it.box.isEmpty()); if (!gFoco.visible) return; it.box.getCenter(gFoco.position); it.box.getSize(gFoco.scale).addScalar(0.014); });       // realce firme: nada de pulsar (com o ponteiro parado em cima de um botão da bancada, a peça ficava piscando)
  function realcarLig() { gLigFoco.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gLigFoco.clear(); if (!ligFoco) return; for (const g of [gTubos, gCabos, gFixos]) for (const o of g.children) if (o.userData.k === ligFoco && o.userData.pts) tubo(o.userData.pts, o.userData.r * 2.6, matLigFoco, gLigFoco, 8).userData.alca = { nada: true }; }

  // ------------------------------------------------------------------ modo de ligação e de arrumação
  raiz.add(gMarc); gMarc.visible = false;
  const quente = (id) => id === pendente || (!!arrasto && arrasto.tipo === 'fio' && (id === arrasto.de || id === arrasto.para));
  function aplicarModo() { gMarc.visible = !!modo; rot.domElement.classList.toggle('ligando', !!modo); for (const id in marcas) { const o = marcas[id], via = ehVia(id), pt = pontos[id]; o.visible = !!(pt && pt.on) && (modo === 'ar' ? via : (modo === 'el' || modo === 'mm') ? !via : false); o.material = quente(id) ? matSel : via ? matAr : matEl; }
    gAlcas.visible = arrumando; for (const id in tags) if (tags[id]) tags[id].element.classList.toggle('sel', !!selecionado && itens[selecionado] && itens[selecionado].tagSel === id); }

  // ------------------------------------------------------------------ rótulo vivo do compressor (os das peças da bancada ficam em cada item)
  const fmt = (v, c = 1) => Number(v).toFixed(c).replace('.', ',');
  anim.push((S) => { const pn = S.pn, e = tags['0P'] && tags['0P'].element.lastChild, tx = ` ${fmt(pn.tanque)} bar · ${{ parado: 'parado', partindo: 'partindo', carga: 'em carga', alivio: 'em alívio', espera: 'em espera' }[pn.comp.estado]}`; if (e && e.textContent !== tx) e.textContent = tx; });

  // ------------------------------------------------------------------ ponteiro: botões, ajustes, ligação e arrumação
  const raio = new THREE.Raycaster(), mouse = new THREE.Vector2(); let segurando = null, baixou = null;
  const planoPlaca = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y0), planoAlca = new THREE.Plane(), tmp = new THREE.Vector3();
  function mira(ev) { const r = renderer.domElement.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(mouse, camera); return r; }
  const itemDe = (o) => { while (o) { if (o.userData && o.userData.item) return itens[o.userData.item]; o = o.parent; } return null; };
  /** Mais próximo na tela (para dedo e para marcadores pequenos). */
  function perto(lista, r, limite) { let melhor = null, dm = limite; for (const o of lista) { o.getWorldPosition(tmp); const v = tmp.project(camera); if (v.z > 1) continue; const d = Math.hypot((v.x - mouse.x) * r.width / 2, (v.y - mouse.y) * r.height / 2); if (d < dm) { dm = d; melhor = o; } } return melhor; }
  function alvo(ev) { const r = mira(ev);
    if (modo) { const ms = Object.values(marcas).filter((o) => o.visible), h = raio.intersectObjects(ms, false); if (h.length) return { ponto: h[0].object.userData.ponto }; const p = perto(ms, r, 22); if (p) return { ponto: p.userData.ponto };
      const l = raio.intersectObjects([gTubos, gCabos, gFixos], true); if (l.length && l[0].object.userData.lig) return { lig: l[0].object.userData.lig, k: l[0].object.userData.k, pt: l[0].point.clone() }; if (l.length && l[0].object.userData.kf) return { k: l[0].object.userData.kf, pt: l[0].point.clone(), fixo: true }; return null; }
    if (arrumando) { const a = perto(gAlcas.children, r, 16); if (a) return { alca: a }; }
    for (const x of raio.intersectObjects(raiz.children, true)) { const o = x.object; if (!o.visible || !o.isMesh || o.userData.alca || o.userData.ponto) continue; if (o.material && !Array.isArray(o.material) && o.material.opacity < 0.5) continue;
      if (arrumando) { if (o.userData.lig) continue; const it = itemDe(o); return it ? { item: it } : null; }
      const sob = itemDe(o); if (o.userData.acao) return { acao: o.userData.acao, obj: o, sob }; if (o.userData.lig) return { ligSob: o.userData.k, k: o.userData.k, pt: x.point.clone() }; if (o.userData.kf) return { k: o.userData.kf, pt: x.point.clone(), fixo: true }; return sob ? { sob } : null; }
    return null; }
  /** Dá para pôr o item ali? Fica dentro da placa (ou do quadro) e não atravessa outra peça; só pode sair de cima de uma em que já estava. */
  function livre(it, x, z, r, atual) {
    const A = pegada(it, x, z, r), fora = it.plano === 'quadro' ? (a) => a[0] < -QUADRO.x || a[1] > QUADRO.x || a[2] < QUADRO.yBaixo || a[3] > QUADRO.yCima : it.soX ? (a) => a[0] < -PLACA.x || a[1] > PLACA.x : (a) => a[0] < -PLACA.x || a[1] > PLACA.x || a[2] < PLACA.zTras || a[3] > PLACA.zFrente;
    if (A.some(fora)) return false; const antes = atual && pegada(it, atual[0], atual[1], atual[2]);
    for (const id in itens) { const o = itens[id]; if (o === it || o.plano !== it.plano) continue; const p = posDe(id); if (!p) continue; const B = pegada(o, p[0], p[1], p[2]); if (cruza(A, B) && !(antes && cruza(antes, B))) return false; }
    return true; }
  const planoQuadro = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(QUADRO.z + 0.03));
  /** Onde o ponteiro está no plano do item: [x, z] na placa ou [x, altura] no quadro. */
  function noPlano(it) { if (it.plano === 'quadro') return raio.ray.intersectPlane(planoQuadro, tmp) ? [tmp.x, tmp.y] : null; return raio.ray.intersectPlane(planoPlaca, tmp) ? [tmp.x, tmp.z] : null; }
  // ---- ligar arrastando, como na bancada do CFW500: aperta num ponto, puxa o fio (ele acompanha o ponteiro, com barriga) e solta em cima do outro ponto
  const gElast = novo(); raiz.add(gElast); const matElA = new THREE.MeshBasicMaterial({ color: 0x00a2ff, depthTest: false, transparent: true, opacity: 0.92 }), matElC = new THREE.MeshBasicMaterial({ color: 0xff8a1e, depthTest: false, transparent: true, opacity: 0.92 });
  const semElastico = () => { gElast.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gElast.clear(); };
  function elastico(ev, r) { const a = arrasto, P = pontos[a.de]; if (!P || Math.hypot(ev.clientX - baixou[0], ev.clientY - baixou[1]) < 6) return;
    const cands = Object.values(marcas).filter((o) => o.visible && o.userData.ponto !== a.de), h = raio.intersectObjects(cands, false), m2 = h.length ? h[0].object : perto(cands, r, 26), para = m2 ? m2.userData.ponto : null, Q = para && pontos[para];
    let fim; if (Q) fim = Q.p.clone(); else { camera.getWorldDirection(tmp); planoAlca.setFromNormalAndCoplanarPoint(tmp.clone().negate(), P.p); fim = raio.ray.intersectPlane(planoAlca, new THREE.Vector3()); if (!fim) return; }
    const mudou = para !== a.para || !a.mexeu; a.para = para; a.mexeu = true; if (mudou) aplicarModo();
    const s1 = P.p.clone().addScaledVector(P.d, 0.03), f1 = Q ? Q.p.clone().addScaledVector(Q.d, 0.03) : fim, d = s1.distanceTo(f1), meio = s1.clone().lerp(f1, 0.5); meio.y -= Math.min(0.1, d * 0.2);
    const pts = [P.p, s1, meio, f1]; if (Q) pts.push(fim); semElastico(); if (!a.via) { const cn = api.corCabo && api.corCabo(); matElC.color.set(cn && COR_CABO[cn] !== undefined ? COR_CABO[cn] : 0xff8a1e); } const o = tubo(pts.map((v) => v.toArray()), a.via ? 0.003 : 0.0019, a.via ? matElA : matElC, gElast, 6); o.castShadow = false; o.renderOrder = 12; }
  /** Pegar um tubo ou cabo pelo corpo: o ponto de forma mais perto de onde pegou passa a acompanhar o ponteiro. */
  function puxar(k, pt) { const as = gAlcas.children.filter((q) => q.userData.alca.k === k); if (!as.length) return false; as.sort((x, y) => x.position.distanceToSquared(pt) - y.position.distanceToSquared(pt)); const al = as[0], u = al.userData.alca;
    camera.getWorldDirection(tmp); planoAlca.setFromNormalAndCoplanarPoint(tmp.clone().negate(), pt); arrasto = { tipo: 'alca', k: u.k, n: u.n, base: u.base, d: (S.formas[u.k] || [0, 0, 0, 0, 0, 0]).slice(), off: al.position.clone().sub(pt) }; controles.enabled = false; return true; }
  ouvir(renderer.domElement, 'pointermove', (ev) => {
    if (arrasto && arrasto.tipo === 'fio') { elastico(ev, mira(ev)); return; }
    if (arrasto && !arrasto.solto) { mira(ev);
      if (arrasto.tipo === 'item') { const it = itens[arrasto.id], q = noPlano(it); if (!q) return; const nx = Math.round((q[0] - arrasto.dx) * 200) / 200, nz = it.soX ? arrasto.z : Math.round((q[1] - arrasto.dz) * 200) / 200, r = S.pos[arrasto.id][2], at = [arrasto.x, arrasto.z, r];
        if (livre(it, nx, nz, r, at)) { arrasto.x = nx; arrasto.z = nz; } else if (livre(it, nx, arrasto.z, r, at)) arrasto.x = nx; else if (livre(it, arrasto.x, nz, r, at)) arrasto.z = nz; else return; arrasto.mexeu = true; sujo = true; }
      else { if (!raio.ray.intersectPlane(planoAlca, tmp)) return; if (arrasto.off) { if (!arrasto.mexeu && Math.hypot(ev.clientX - baixou[0], ev.clientY - baixou[1]) < 6) return; tmp.add(arrasto.off); } const n = arrasto.n * 3, d = arrasto.d = arrasto.d.slice(); d[n] = tmp.x - arrasto.base.x; d[n + 1] = tmp.y - arrasto.base.y; d[n + 2] = tmp.z - arrasto.base.z; arrasto.mexeu = true; sujo = true; renderer.domElement.style.cursor = 'grabbing'; }
      return; }
    if (ev.buttons) return; const a = alvo(ev); renderer.domElement.style.cursor = !a ? '' : a.item || a.alca || a.ligSob || a.fixo ? 'grab' : a.ponto ? 'crosshair' : 'pointer';
    const s = a && (a.sob || a.item) ? (a.sob || a.item).id : null, l = a && a.ligSob ? a.ligSob : null; if (s !== sobAgora.i || l !== sobAgora.l) { sobAgora = { i: s, l }; if (api.sobre) api.sobre(s); if (api.sobreLig) api.sobreLig(l); } });
  ouvir(renderer.domElement, 'pointerleave', () => { if (sobAgora.i || sobAgora.l) { sobAgora = { i: null, l: null }; if (api.sobre) api.sobre(null); if (api.sobreLig) api.sobreLig(null); } });
  ouvir(renderer.domElement, 'pointerdown', (ev) => { baixou = [ev.clientX, ev.clientY]; if (arrasto) return; const a = alvo(ev); if (!a) return;
    if (a.ponto && modo !== 'mm') { arrasto = { tipo: 'fio', de: a.ponto, para: null, via: ehVia(a.ponto), mexeu: false }; controles.enabled = false; return; }
    if (a.k && a.pt && modo !== 'mm' && puxar(a.k, a.pt)) return;
    if (a.acao && a.acao.segura) { segurando = a.acao; controles.enabled = false; api.enviar({ cmd: a.acao.cmd, id: a.acao.id, lado: a.acao.lado, v: true }); }
    else if (a.item) { const it = a.item, p = S.pos[it.id], q = noPlano(it) || [p[0], p[1]]; arrasto = { tipo: 'item', id: it.id, x: p[0], z: p[1], dx: q[0] - p[0], dz: q[1] - p[1] }; controles.enabled = false; api.escolherFixo(it.id); renderer.domElement.style.cursor = 'grabbing'; }
    else if (a.alca) { const u = a.alca.userData.alca; camera.getWorldDirection(tmp); planoAlca.setFromNormalAndCoplanarPoint(tmp.clone().negate(), a.alca.position); arrasto = { tipo: 'alca', k: u.k, n: u.n, base: u.base, d: (S.formas[u.k] || [0, 0, 0, 0, 0, 0]).slice() }; controles.enabled = false; } });
  ouvir(window, 'pointerup', () => {
    if (arrasto && arrasto.tipo === 'fio') { const a = arrasto; arrasto = null; controles.enabled = true; semElastico(); aplicarModo(); if (a.mexeu && a.para) api.ligar(a.de, a.para); else if (a.mexeu) api.avisar(a.via ? 'Solte o tubo em cima de outra conexão (ponto azul).' : 'Solte o cabo em cima de outro borne (ponto amarelo).'); return; }
    if (segurando) { api.enviar({ cmd: segurando.cmd, id: segurando.id, lado: segurando.lado, v: false }); segurando = null; controles.enabled = true; }
    if (arrasto && !arrasto.solto) { const a = arrasto; controles.enabled = true; renderer.domElement.style.cursor = ''; if (!a.mexeu) { arrasto = null; return; }
      a.solto = t;                                     // fica na posição solta até o núcleo confirmar (a revisão muda)
      if (a.tipo === 'item') api.enviar({ cmd: 'mover', id: a.id, x: a.x, z: a.z }); else api.enviar({ cmd: 'forma', k: a.k, d: a.d }); } });
  let sujo = false, assSombra = '', tMovSombra = 0;
  ouvir(renderer.domElement, 'click', (ev) => { if (baixou && Math.hypot(ev.clientX - baixou[0], ev.clientY - baixou[1]) > 5) return; const a = alvo(ev); if (!a) { api.escolherFixo(null); return; }
    if (a.ponto) return api.ponto(a.ponto); if (a.lig) return api.remover(a.lig); if (a.item || a.alca || a.ligSob) return;
    if (!a.acao) { if (a.sob && api.escolher) api.escolher(a.sob.id); return; }
    const c = a.acao; if (c.segura) return; if (c.ajuste) return api.ajustar(c, ev.clientX, ev.clientY);
    if (c.cmd === 'emergComp') return api.enviar({ cmd: 'compressor', emerg: 'alternar' }); if (c.cmd === 'multimetroModo') return api.multimetroModo(); api.enviar(Object.assign({}, c)); });
  ouvir(renderer.domElement, 'contextmenu', (ev) => { const a = alvo(ev), l = a && (a.lig ? (a.lig.tipo === 'fio' ? a.k : null) : a.ligSob); if (l && !ehVia(l.split('|')[0]) && api.pintar) { ev.preventDefault(); api.pintar(l); } });
  ouvir(renderer.domElement, 'dblclick', (ev) => { if (modo) return; mira(ev);
    if (arrumando) { const a = perto(gAlcas.children, renderer.domElement.getBoundingClientRect(), 16); if (a) api.enviar({ cmd: 'forma', k: a.userData.alca.k, d: null }); return; }
    for (const x of raio.intersectObjects(raiz.children, true)) { if (!x.object.visible || !x.object.isMesh) continue; if (x.object.userData.comp) return api.estudio(x.object.userData.comp); if (x.object.material && !Array.isArray(x.object.material) && x.object.material.opacity < 0.5) continue; return; } });
  function selecionar(id) { selecionado = id && itens[id] ? id : null; aplicarModo(); }
  const infoDe = (id) => (itens[id] ? { id, nome: `${itens[id].tagSel && itens[id].tagSel !== itens[id].nome ? itens[id].tagSel + ' · ' : ''}${itens[id].nome}`, gira: !itens[id].soX && itens[id].plano === 'placa' && !!S.pos[id], sai: !F.sempre.includes(id), estudio: itens[id].est } : null);

  // ------------------------------------------------------------------ laço de desenho
  let antes = performance.now(), t = 0, voo = null, w = 0, h = 0, pausado = false;
  function tamanho() { const nw = host.clientWidth, nh = host.clientHeight; if (!nw || !nh || (nw === w && nh === h)) return; w = nw; h = nh; camera.aspect = w / h; camera.updateProjectionMatrix(); R.tamanho(w, h); rot.setSize(w, h); }
  new ResizeObserver(tamanho).observe(host); tamanho();
  function passo(dt) {
    if (voo) { voo.k = Math.min(1, voo.k + dt / 0.7); const e = voo.k * voo.k * (3 - 2 * voo.k); camera.position.lerpVectors(voo.p0, voo.p1, e); controles.target.lerpVectors(voo.t0, voo.t1, e); if (voo.k >= 1) voo = null; }
    if (esp) { voo = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k); if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } }
    else if (!vr) {
      controles.dampingFactor = Math.min(0.5, 1 - Math.pow(0.91, dt * 60));     // a câmera "assenta" no mesmo tempo num computador rápido ou lento
      controles.update();
    }
    sala.visible = !!vr || (!!esp && naSala(esp.p));
    if (modo || arrumando) { const k = (2 * Math.tan(camera.fov * Math.PI / 360) / h), esc = (o, px, raioGeo, f = 1) => o.scale.setScalar(Math.max(1, camera.position.distanceTo(o.position) * k * px / raioGeo) * f); if (modo) for (const id in marcas) { const o = marcas[id]; if (o.visible) esc(o, 6.5, 0.0045, quente(id) ? 1.6 : 1); } if (arrumando) for (const o of gAlcas.children) esc(o, 7, 0.0055); }
    if (S) {
      if (arrasto && arrasto.solto && t - arrasto.solto > 0.6) { arrasto = null; rev = -1; }
      if (S.rev !== rev) { rev = S.rev; if (arrasto && arrasto.solto) arrasto = null; sincronizar(); sujo = false; }
      else if (sujo && arrasto) { sujo = false; if (arrasto.tipo === 'item') { const it = itens[arrasto.id]; posicionar(it, posDe(arrasto.id)); for (const id in marcas) { const pt = pontos[id]; if (pt) marcas[id].position.copy(pt.p).addScaledVector(pt.d, 0.004); } } refazerLigacoes(); atualizarPontas(S, true); R.sombra(); }
      for (const f of anim) f(S, dt, t); for (const id in itens) for (const f of itens[id].anim) f(S, dt, t); atualizarPontas(S);
      // sombras: só são refeitas quando alguma coisa que faz sombra mudou de lugar (e por mais meio segundo, para os movimentos suaves terminarem)
      { const pn = S.pn, c = pn.cil; let a = `${S.rev}|${pn.registro}|${pn.comp.emerg}`; for (const id in c) a += '|' + c[id].x; a += JSON.stringify(S.proc) + JSON.stringify(S.el.acion) + JSON.stringify(pn.botao) + JSON.stringify(pn.manual) + JSON.stringify(S.el.rele) + (S.mm ? JSON.stringify(S.mm) : '');
        if (a !== assSombra) { assSombra = a; tMovSombra = t; } if (t - tMovSombra < 0.6 || arrasto) R.sombra(); }
    }
    if (vr) { if (vr.ponto) uPonto.value = vr.ponto(); R.sombrear(); vr.quadro(dt, t); return; }       /* realidade virtual: quem desenha, um olho de cada vez, é o vr.js */
    nitidez();
    R.desenhar(); rot.render(cena, camera);
  }
  /** Ajustes que dependem da distância da câmera: plano de corte próximo, largura mínima dos tubos e tamanho dos nomes. */
  const CAIXA = new THREE.Box3(new THREE.Vector3(-3.2, 0, -0.97), new THREE.Vector3(1.35, 2.1, 0.85)), vRot = new THREE.Vector3();
  function nitidez() {
    // quanto mais longe a câmera está de tudo, mais longe pode começar o campo de visão: a profundidade fica muito mais precisa
    // (sem isso, de longe, as etiquetas e as chapas "brigam" e a sombra de contato granula)
    const perto = Math.max(0.02, Math.min(0.5, CAIXA.distanceToPoint(camera.position) * 0.3)); if (Math.abs(perto - camera.near) > camera.near * 0.06) { camera.near = perto; camera.updateProjectionMatrix(); }
    uPonto.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, h);
    // nomes das peças: de longe diminuem, perdem o valor e por fim somem, em vez de cobrirem a bancada
    for (const o of rotulos) { const e = o.element; if (!e.classList.contains('tag')) continue; const d = o.getWorldPosition(vRot).distanceTo(camera.position), z = d < 2.6 ? 1 : d > 6 ? 0.72 : Math.round((1 - (d - 2.6) / 3.4 * 0.28) * 25) / 25, f = d > 7.2 ? 2 : d > 4.4 ? 1 : 0;
      if (o.userData.z !== z) { o.userData.z = z; e.style.fontSize = z === 1 ? '' : `${(11 * z).toFixed(1)}px`; } if (o.userData.f !== f) { o.userData.f = f; e.classList.toggle('longe', f === 1); e.classList.toggle('some', f === 2); } }
  }
  function quadro() { requestAnimationFrame(quadro); const agora = performance.now(), dt = Math.min(0.1, (agora - antes) / 1000); antes = agora; t += dt; if (!w || pausado || (!vr && host.offsetParent === null)) return; passo(dt); }
  requestAnimationFrame(quadro);

  return {
    atualizar(novoS) { S = novoS; },
    vista(nome) { const v = VISTAS[nome]; if (!v) return; voo = { k: 0, p0: camera.position.clone(), t0: controles.target.clone(), p1: new THREE.Vector3(...v[0]), t1: new THREE.Vector3(...v[1]) }; },
    focar(id) { const it = itens[F.donos[id] || id]; const o = pecas[id] || (it && it.h); if (!o) return; const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = Math.max(0.12, b.getSize(new THREE.Vector3()).length()); voo = { k: 0, p0: camera.position.clone(), t0: controles.target.clone(), p1: c.clone().add(new THREE.Vector3(r * 0.5, r * 0.9, r * 1.5)), t1: c }; },
    modo(novoModo, pend) { modo = novoModo; pendente = pend || null; aplicarModo(); },
    /** Modo "Arrumar a bancada": arrastar peças e puxar tubos e cabos pelas alças. */
    arrumar(v) { arrumando = v; aplicarModo(); },
    /** Girar o item selecionado um quarto de volta, se couber. */
    girar(id) { const it = itens[id]; if (!it || it.soX || !S.pos[id]) return false; const p = S.pos[id]; for (const r of [p[2] + 1, p[2] + 2, p[2] + 3]) if (livre(it, p[0], p[1], r, p)) { api.enviar({ cmd: 'mover', id, r }); return true; } return false; },
    rotulos(v) { rotulos.forEach((o) => { o.visible = v; }); }, pressao(v) { verPressao = v; }, imagem(v) { R.imagem(v); },
    pausa(v) { pausado = v; },
    // ---- realidade virtual: a página do celular usa esta mesma cena (parâmetro vr); a tela do PC usa o espelho do óculos
    tres: { THREE, cena, renderer, mundo: raiz, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },
    pronto: () => !!S && rev === S.rev,
    parar(v) { pausado = !!v; }, desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { t += ms / 1000; passo(ms / 1000); } },
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    acoes, sala: () => ({ ...SALA, visivel: sala.visible }),
    /** Espelho do óculos: pose = { p: [x, y, z], q: [x, y, z, w], fov }; null devolve a câmera de antes. */
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controles.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controles.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controles.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      controles.enabled = false; voo = null; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    // ---- só para os testes automáticos e para gerar as figuras do guia
    centroAcao(cmd, id) { let r = null; raiz.traverse((o) => { const a = o.userData.acao; if (!r && a && a.cmd === cmd && (id === undefined || a.id === id)) r = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); }); return r; },
    centroItem(id) { const b = new THREE.Box3().setFromObject(itens[id].lista[0][0]); return b.getCenter(new THREE.Vector3()); },
    alcaDe(k, n = 0) { const o = gAlcas.children.find((q) => q.userData.alca.k === k && q.userData.alca.n === n); return o ? o.position.clone() : null; },
    pegadas() { const r = {}; for (const id in itens) if (posDe(id)) { const p = posDe(id); r[id] = pegada(itens[id], p[0], p[1], p[2]).map((a) => a.map((v) => Math.round(v * 1000) / 1000)); } return r; },
    naTela(v3) { const v = v3.clone().project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    /** Um quadro só, com a câmera já no lugar (vista pelo nome, foco numa peça ou [posição, alvo]). O laço fica parado. */
    foto(v) { pausado = true; voo = null; if (v) { let c = typeof v === 'string' ? VISTAS[v] : v; if (!c && pecas[v]) { const b = new THREE.Box3().setFromObject(pecas[v]), ce = b.getCenter(new THREE.Vector3()), r = Math.max(0.12, b.getSize(new THREE.Vector3()).length()); c = [ce.clone().add(new THREE.Vector3(r * 0.5, r * 0.9, r * 1.5)).toArray(), ce.toArray()]; } camera.position.set(...c[0]); controles.target.set(...c[1]); } tamanho(); for (let i = 0; i < 3; i++) passo(0.02); },
    medida() { const i = renderer.info; i.autoReset = false; i.reset(); renderer.shadowMap.needsUpdate = true; R.desenhar(true); const r = { chamadas: i.render.calls, triangulos: i.render.triangles, geometrias: i.memory.geometries, texturas: i.memory.textures, escala: R.escala(), alta: R.alta() }; i.autoReset = true; let m = 0, v = 0, cs = 0; cena.traverse((o) => { if (o.isMesh) { m++; if (o.castShadow) cs++; } }); r.malhas = m; r.fazemSombra = cs; return r; },
    cena: () => cena, camera: () => camera, ritmo: () => R.ritmo(), escala: () => R.escala(), sombras: () => R.sombras(), custo: () => ({ prog: renderer.info.programs.length, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, sinc: nSinc }), pontosTela: () => [renderer.domElement.width, renderer.domElement.height, renderer.getPixelRatio()],
    peca: (id) => pecas[id],
    /** Para a tela: dados da peça escolhida, miniatura 3D de um tipo, e "quero esta peça perto deste ponto da tela". */
    info: (id) => infoDe(id), selecionar(id) { selecionar(id); }, miniatura, desejar(id, cx, cy) { desejos[id] = [cx, cy]; },
    /** Realce cruzado: a peça (item) e o tubo ou cabo ("a|b") que estão em foco no diagrama ou no 3D. */
    foco(id) { foco = id && itens[id] ? id : null; }, emFoco: () => [foco, ligFoco], focoLig(k) { if (k !== ligFoco) { ligFoco = k || null; realcarLig(); } },
    /** Centro de um item na tela, ou null se estiver fora da vista (para a linha que liga ao símbolo do diagrama). */
    centroTela(id) { const it = itens[id]; if (!it || !it.box || !w) return null; const c = it.box.getCenter(new THREE.Vector3()), v = c.clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null; const r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    pontos, vistas: Object.keys(VISTAS),
  };
}
