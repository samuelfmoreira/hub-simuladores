/*
 * Vista 3D da célula com o UR5e (three.js).
 * O braço é montado sobre a mesma cinemática do controlador simulado, então o que
 * se vê é exatamente o que o Modbus e o EtherNet/IP reportam.
 *
 *   js/3d/base.js       utilidades de geometria, rótulos e texturas
 *   js/3d/materiais.js  biblioteca de materiais (texturas desenhadas por código)
 *   js/3d/robo3d.js     braço UR5e (malhas oficiais), garra, dispensador e marcador do TCP
 *   js/3d/ambiente.js   a célula: mesa, Control Box, painel com IHM, torre e scanner de segurança
 *   js/3d/galpao.js     entorno de fábrica          js/3d/laboratorio.js  entorno de escola técnica
 *   js/3d/equip.js      equipamentos de cada processo (esteiras, CNC, pallet, Sistema de Visão…)
 *   js/3d/linha.js      máquinas vizinhas da mini linha, estação de transferência, magazine de pallets
 */
import { THREE, K, setM, rotulo, fundir, CAMADA_ROTULOS } from './3d/base.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { criarRobo } from './3d/robo3d.js';
import { criarAmbiente, criarIluminacao } from './3d/ambiente.js';
import { construirCena, novaPeca, atualizarPeca } from './3d/equip.js';
import './3d/linha.js';

const canvas = document.getElementById('c3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const cena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, 1, 0.02, 60);
cam.up.set(0, 0, 1); cam.layers.enable(CAMADA_ROTULOS);
cam.position.set(0.95, -1.6, 0.95);
const ctl = new OrbitControls(cam, canvas);
ctl.target.set(-0.42, 0.02, 0.1);
ctl.enableDamping = true; ctl.dampingFactor = 0.12;
ctl.minDistance = 0.12; ctl.maxDistance = 9;
ctl.zoomSpeed = 0.9; ctl.rotateSpeed = 0.8;
ctl.update();

// preferências da vista (ficam guardadas no navegador)
const lembrar = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
function opcao(id, chave, padrao, aoMudar) {
  const el = document.getElementById(id);
  let v = lembrar(chave); v = v == null ? padrao : v === '1';
  if (el) { el.checked = v; el.addEventListener('change', () => { lembrar(chave, el.checked ? '1' : '0'); if (aoMudar) aoMudar(el.checked); }); }
  if (aoMudar) aoMudar(v);
  return () => (el ? el.checked : v);
}

// ---------------- luz, ambiente e robô ----------------
const luz = criarIluminacao(cena, renderer);
const ambiente = criarAmbiente(cena);
const robo = criarRobo(cena);
const verTcp = opcao('chkTcp', 'ur5e.tcp', true);
let comEntorno = true;
opcao('chkFabrica', 'ur5e.fabrica', true, (v) => { comEntorno = v; ambiente.mostrarEntorno(v); luz.ambiente(ambiente.entorno, v); });
const verRefs = opcao('chkRefs', 'ur5e.refs', true);
const verRotulos = opcao('chkRotulos', 'ur5e.rotulos', true);

// ---------------------------------------------------------------------------
//  CENA DO PROCESSO INDUSTRIAL
//  O servidor envia uma lista declarativa de equipamentos (src/processos/*.js) e
//  o estado dinâmico (din). Aqui só desenhamos.
// ---------------------------------------------------------------------------
const raizProc = new THREE.Group(); cena.add(raizProc);
let ctx = null, cenaAtual = { serie: -1 }, refs = null, cordao = null, rotulos = [];
const pecas = new Map();
function descartar(g) {
  for (const o of [...g.children]) { g.remove(o); o.traverse(x => { if (x.geometry && !x.geometry.userData.fixa) x.geometry.dispose(); }); }
}
function montarCena(d) {
  descartar(raizProc);
  for (const [, m] of pecas) cena.remove(m); pecas.clear();
  ambiente.definir(d.ambiente); luz.ambiente(ambiente.entorno, comEntorno);        // galpão de fábrica ou laboratório de escola
  ctx = { raiz: raizProc, grupos: {}, leds: {}, esteiras: {}, anims: [] };
  construirCena(d.lista, ctx);
  // junta as malhas paradas (os grupos móveis continuam separados)
  const moveis = Object.values(ctx.grupos);
  for (const g of moveis) fundir(g);
  fundir(raizProc, moveis);
  rotulos = []; raizProc.traverse(o => { if (o.userData.rotulo) rotulos.push(o); });
  // pontos de referência do roteiro (marcador + nome)
  refs = new THREE.Group();
  const geoRef = new THREE.SphereGeometry(0.004, 12, 8), matRef = new THREE.MeshBasicMaterial({ color: 0xff3b8d, depthTest: false, transparent: true, opacity: 0.9 });
  for (const pt of d.pontos || []) {
    const e = new THREE.Mesh(geoRef, matRef); e.position.set(...pt.p); e.renderOrder = 9; e.userData.semAO = true; e.layers.set(CAMADA_ROTULOS); refs.add(e);
    const r = rotulo(pt.nome, 0.62); r.position.set(pt.p[0], pt.p[1], pt.p[2] + 0.028); r.material.opacity = 0.9; refs.add(r);
  }
  raizProc.add(refs);
  // cordão de cola: pequenos segmentos presos ao gabarito
  const geoCola = new THREE.SphereGeometry(0.0026, 10, 6); geoCola.scale(1, 1, 0.62);
  cordao = new THREE.InstancedMesh(geoCola, new THREE.MeshPhysicalMaterial({ color: 0x16181b, roughness: 0.22, clearcoat: 0.6 }), 3000);
  cordao.count = 0; cordao.frustumCulled = false; cordao.castShadow = false; cordao.userData = { serie: -1, ult: null, semAO: true };
  (ctx.grupos.gab || raizProc).add(cordao);
  cenaAtual = d;
}
let buscando = false;
async function conferirCena(serie) {
  if (buscando || serie === cenaAtual.serie) return;
  buscando = true;
  try { const d = await (await fetch('/api/cena')).json(); montarCena(d); } catch (e) { console.error(e); }
  buscando = false;
}
const mTmp = new THREE.Matrix4(), aux = { flange: null, tcp: null };
function atualizarProcesso(cel, tcp, dt) {
  conferirCena(cel.serieCena);
  if (!ctx) return;
  const din = cel.din || {};
  for (const id in ctx.grupos) { const g = ctx.grupos[id], d = din[id]; if (d && d.dp) g.position.set(d.dp[0], d.dp[1], d.dp[2]); if (d && d.vis !== undefined) g.visible = d.vis; }
  for (const id in ctx.leds) ctx.leds[id](din[id] && din[id].on ? 1 : 0);
  for (const id in ctx.esteiras) { const e = ctx.esteiras[id], v = din[id] ? din[id].v : 0; if (v) { e.tx.offset.x -= v * dt / e.periodo; if (e.gira) e.gira(v * dt); } }
  aux.flange = robo.braco.elos[6].matrix; aux.tcp = tcp;
  for (const f of ctx.anims) f(din, dt, aux);
  if (refs) refs.visible = verRefs();
  const vr = verRotulos(); for (const o of rotulos) o.visible = vr;
  // cordão de cola: acrescenta material onde o bico está depositando
  if (cordao && din.cola) {
    const u = cordao.userData;
    if (u.serie !== din.cola.serie) { u.serie = din.cola.serie; cordao.count = 0; u.ult = null; }
    if (din.cola.ativo && cordao.count < 3000) {
      const g = cordao.parent.position, p = [tcp[0] - g.x, tcp[1] - g.y, tcp[2] - g.z];
      if (!u.ult || Math.hypot(p[0] - u.ult[0], p[1] - u.ult[1]) > 0.0016) {
        const n = u.ult ? Math.min(12, Math.ceil(Math.hypot(p[0] - u.ult[0], p[1] - u.ult[1]) / 0.002)) : 1;   // preenche o trecho (o estado chega a 30 Hz)
        for (let k = 1; k <= n && cordao.count < 3000; k++) {
          const f = k / n, a = u.ult || p;
          mTmp.makeTranslation(a[0] + (p[0] - a[0]) * f, a[1] + (p[1] - a[1]) * f, din.cola.z != null ? din.cola.z : 0.0612);
          cordao.setMatrixAt(cordao.count++, mTmp);
        }
        cordao.instanceMatrix.needsUpdate = true; u.ult = p;
      }
    } else if (!din.cola.ativo) u.ult = null;
  }
}
function atualizarPecas(lista) {
  const vivas = new Set();
  for (const p of lista) {
    vivas.add(p.id);
    let m = pecas.get(p.id);
    if (!m) { m = novaPeca(p); cena.add(m); pecas.set(p.id, m); }
    atualizarPeca(m, p);
    setM(m, K.poseParaMat(p.pose));
  }
  for (const [id, m] of pecas) if (!vivas.has(id)) { cena.remove(m); pecas.delete(id); }
}

// ---------------- câmeras ----------------
const CAMS = {
  geral: [[0.95, -1.6, 0.95], [-0.42, 0.02, 0.1]],
  frente: [[-0.35, -2.2, 0.6], [-0.35, 0, 0.18]],
  topo: [[-0.45, -0.01, 2.9], [-0.45, 0, 0]],
  garra: [[-0.05, -1.05, 0.6], [-0.43, 0, 0.12]],
  operador: [[0.75, -2.7, 0.78], [-0.45, 0.05, 0.12]],
  fabrica: [[3.0, -4.1, 1.75], [-0.7, 0.3, 0.05]],
};
let camAnim = null;
function irPara(p, t) { camAnim = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), k: 0 }; }
document.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => { const c = CAMS[b.dataset.cam]; if (c) irPara(c[0], c[1]); });

// ---------------- freedrive: arrastar o braço ----------------
const ray = new THREE.Raycaster();
let arrasto = null, estado = null;
const ponteiro = (ev) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); };
canvas.addEventListener('pointerdown', (ev) => {
  if (!estado || !estado.freedriveAtivo) return;
  ray.setFromCamera(ponteiro(ev), cam);
  if (!ray.intersectObjects(robo.malhas()).length) return;
  const p = new THREE.Vector3(...estado.pose.slice(0, 3));
  const n = new THREE.Vector3(); cam.getWorldDirection(n);
  arrasto = { plano: new THREE.Plane().setFromNormalAndCoplanarPoint(n.negate(), p) };
  ctl.enabled = false; canvas.setPointerCapture(ev.pointerId);
});
canvas.addEventListener('pointermove', (ev) => {
  if (!arrasto) return;
  ray.setFromCamera(ponteiro(ev), cam);
  const pt = new THREE.Vector3();
  if (ray.ray.intersectPlane(arrasto.plano, pt)) window.urCmd && window.urCmd('freedriveTcp', { pos: [pt.x, pt.y, Math.max(0.01, pt.z)] });
});
const soltar = () => { arrasto = null; ctl.enabled = true; };
canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);

// ---------------- qualidade alta: oclusão de ambiente (sombras de contato) ----------------
let composer = null, carregandoQ = false, querQualidade = false, lento = 0;
async function prepararQualidade() {
  if (composer || carregandoQ) return;
  carregandoQ = true;
  try {
    const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }, { Pass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/GTAOPass.js'), import('three/addons/postprocessing/OutputPass.js'), import('three/addons/postprocessing/Pass.js')]);
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight), pr = renderer.getPixelRatio();
    const alvo = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(renderer, alvo);
    c.addPass(new RenderPass(cena, cam));
    const ao = new GTAOPass(cena, cam, w, h);
    ao.updateGtaoMaterial({ radius: 0.11, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 12 });
    ao.blendIntensity = 0.9;
    // vidros, rótulos, feixes e marcadores não entram na conta da oclusão
    const esconder = ao.overrideVisibility.bind(ao);
    ao.overrideVisibility = function () {
      esconder();
      const cache = this._visibilityCache;
      this.scene.traverse((o) => { if (o.userData.semAO && !cache.has(o)) { cache.set(o, o.visible); o.visible = false; } });
    };
    c.addPass(ao);
    // rótulos e pontos de referência entram por cima, depois da oclusão (senão ficariam "riscados" pelas sombras)
    const sobre = new Pass(); sobre.needsSwap = false;
    sobre.render = (r, escrita, leitura) => {
      const mask = cam.layers.mask, ac = r.autoClear, su = r.shadowMap.autoUpdate, fundo = cena.background;
      cam.layers.set(CAMADA_ROTULOS); r.autoClear = false; r.shadowMap.autoUpdate = false; cena.background = null;   // sem limpar o que já foi desenhado
      r.setRenderTarget(leitura); r.render(cena, cam);
      cam.layers.mask = mask; r.autoClear = ac; r.shadowMap.autoUpdate = su; cena.background = fundo;
    };
    c.addPass(sobre); c.addPass(new OutputPass());
    composer = c; composer.userData = { w: 0, h: 0 };
  } catch (e) { console.error('Qualidade alta indisponível neste navegador.', e); querQualidade = false; const el = document.getElementById('chkQualidade'); if (el) el.checked = false; }
  carregandoQ = false;
}
opcao('chkQualidade', 'ur5e.qualidade', true, (v) => { querQualidade = v; lento = 0; if (v) prepararQualidade(); luz.sombras(v ? 4096 : 2048); });

// ---------------- laço ----------------
window.addEventListener('ur-estado', (ev) => { estado = ev.detail; });
let tAnt = performance.now(), tamAnt = '';
function redimensionar() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return false;
  const k = w + 'x' + h + 'x' + renderer.getPixelRatio();
  if (k !== tamAnt) { tamAnt = k; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (composer) composer.setSize(w, h); }
  return true;
}
const leg = document.getElementById('leg3d');
let legTxt = '';
function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.1, (t - tAnt) / 1000); tAnt = t;
  if (!redimensionar()) return;
  if (camAnim) {
    camAnim.k = Math.min(1, camAnim.k + dt * 1.6);
    const s = camAnim.k * camAnim.k * (3 - 2 * camAnim.k);
    cam.position.lerpVectors(camAnim.p0, camAnim.p1, s); ctl.target.lerpVectors(camAnim.t0, camAnim.t1, s);
    if (camAnim.k >= 1) camAnim = null;
  }
  ctl.update();
  if (cam.position.z < ambiente.piso + 0.06) cam.position.z = ambiente.piso + 0.06;       // a câmera não atravessa o piso
  if (estado) {
    robo.atualizar(estado, verTcp());
    ambiente.atualizar(estado, dt, cenaAtual.nome ? cenaAtual.nome.replace(/^\d+ · /, '') : '');
    if (estado.celula) { atualizarProcesso(estado.celula, estado.pose, dt); atualizarPecas(estado.celula.pecas); }
    const p = estado.pose, d = 180 / Math.PI;
    const txt = `TCP  X ${(p[0] * 1000).toFixed(1)}  Y ${(p[1] * 1000).toFixed(1)}  Z ${(p[2] * 1000).toFixed(1)} mm<br>` +
      `     RX ${p[3].toFixed(4)}  RY ${p[4].toFixed(4)}  RZ ${p[5].toFixed(4)} rad<br>` +
      `q    ${estado.q.map(v => (v * d).toFixed(1).padStart(7)).join('')} °` +
      (estado.freedriveAtivo ? '<br><b style="color:#6cb8ff">FREEDRIVE: arraste o braço com o mouse</b>' : '') +
      (estado.celula ? `<br>Peças produzidas: ${estado.celula.produzidas}` : '');
    if (txt !== legTxt) { legTxt = txt; leg.innerHTML = txt; }
  }
  if (querQualidade && composer) {
    cam.layers.disable(CAMADA_ROTULOS); composer.render(dt); cam.layers.enable(CAMADA_ROTULOS);
    // em computador sem placa de vídeo dedicada a oclusão pesa: desliga sozinha se os quadros passarem de ~55 ms
    lento = dt > 0.055 ? lento + 1 : Math.max(0, lento - 1);
    if (lento > 45 && !window.__cena3d.fixarQualidade) { querQualidade = false; const el = document.getElementById('chkQualidade'); if (el) { el.checked = false; el.title = 'Desligada automaticamente: a placa de vídeo deste computador não deu conta.'; } lembrar('ur5e.qualidade', '0'); }
  } else renderer.render(cena, cam);
}
// acesso para testes automáticos e diagnóstico (console do navegador)
window.__cena3d = { THREE, cena, cam, ctl, renderer, robo, ambiente, verDe(p, t) { camAnim = null; cam.position.set(...p); ctl.target.set(...t); ctl.update(); }, fixarQualidade: false };
requestAnimationFrame(quadro);
