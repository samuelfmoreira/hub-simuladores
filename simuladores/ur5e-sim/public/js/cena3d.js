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
 *
 * A mesma cena serve a tela do PC e a página de realidade virtual do celular (vr.js): criarCena(alvo, vr).
 * Na tela do PC ela nasce sozinha no canvas #c3d (fim do arquivo) e fica em "cenaPC".
 */
import { THREE, K, setM, rotulo, fundir, CAMADA_ROTULOS } from './3d/base.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { criarRobo } from './3d/robo3d.js';
import { criarAmbiente, criarIluminacao } from './3d/ambiente.js';
import { construirCena, novaPeca, atualizarPeca } from './3d/equip.js';
import './3d/linha.js';

/**
 * Monta a vista 3D.
 * @param {HTMLElement} alvo  o canvas da tela do PC, ou o elemento onde o canvas será criado (página do celular)
 * @param {object|null} vr    null na tela do PC. Na realidade virtual: { leve, pixelRatio, quadro(dt, t) };
 *                            a cena atualiza tudo que se move e chama vr.quadro no lugar do desenho normal.
 */
export function criarCena(alvo, vr = null) {
  let canvas = alvo;
  if (!(alvo instanceof HTMLCanvasElement)) { canvas = document.createElement('canvas'); alvo.appendChild(canvas); }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve), powerPreference: 'high-performance' });   // celular fraco ("imagem leve"): sem antisserrilhado e sem sombra
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve);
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
  ctl.enabled = !vr;                       // no óculos quem manda na câmera é a cabeça
  ctl.update();

  // preferências da vista (ficam guardadas no navegador)
  const lembrar = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  // Na realidade virtual as opções são fixas: sem triedro do TCP, sem pontos de referência, sem nomes flutuantes e sem pós-processamento; o ambiente em volta sempre aparece.
  const FIXO_VR = { 'ur5e.tcp': false, 'ur5e.fabrica': true, 'ur5e.refs': false, 'ur5e.rotulos': false, 'ur5e.qualidade': false };
  const opcoes = {};
  function opcao(id, chave, padrao, aoMudar) {
    const el = vr ? null : document.getElementById(id);
    const o = { el, v: padrao, aoMudar };
    if (vr) o.v = FIXO_VR[chave]; else { const g = lembrar(chave); if (g != null) o.v = g === '1'; }
    if (el) { el.checked = o.v; el.addEventListener('change', () => { o.v = el.checked; lembrar(chave, el.checked ? '1' : '0'); if (aoMudar) aoMudar(el.checked); }); }
    if (aoMudar) aoMudar(o.v);
    opcoes[chave.replace('ur5e.', '')] = o;
    return () => (el ? el.checked : o.v);
  }

  // ---------------- luz, ambiente e robô ----------------
  const luz = criarIluminacao(cena, renderer);
  const ambiente = criarAmbiente(cena);
  const robo = criarRobo(cena);
  // "mundo" da realidade virtual: um grupo com Y para cima e o zero no piso (a cena do simulador usa o sistema do robô: metros, Z para cima, zero no tampo da mesa).
  // A página do celular pendura nele o corpo do observador, o painel e as etiquetas; paraThree/deThree convertem entre os dois sistemas.
  const mundo = new THREE.Group(); mundo.rotation.x = Math.PI / 2; mundo.position.z = ambiente.piso; cena.add(mundo); mundo.updateMatrixWorld(true);
  const paraThree = (p) => new THREE.Vector3(p[0], (p[2] || 0) - ambiente.piso, -p[1]);
  const deThree = (v) => [v.x, -v.z, v.y + ambiente.piso];
  let esp = null, espVolta = null;         // espelho do óculos: a câmera desta tela vai para a cabeça de quem está de óculos
  let gAlcance = null;                    // esfera do alcance do robô (recurso de aula da realidade virtual)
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
  if (!vr) {                               // o celular só observa: na realidade virtual não existe arrastar o braço
  const ponteiro = (ev) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); };
  canvas.addEventListener('pointerdown', (ev) => {
    if (!estado || !estado.freedriveAtivo || esp) return;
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
  const soltar = () => { arrasto = null; ctl.enabled = !esp; };
  canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
  }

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
        if (esp) return;                     // no espelho do óculos os nomes flutuantes não aparecem (quem está de óculos não os vê)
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
  let tAnt = performance.now(), tamAnt = '', parado = false;
  function redimensionar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    const k = w + 'x' + h + 'x' + renderer.getPixelRatio();
    if (k !== tamAnt) { tamAnt = k; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (composer) composer.setSize(w, h); }
    return true;
  }
  const leg = document.getElementById('leg3dTxt') || document.getElementById('leg3d');
  let legTxt = '';
  let idQuadro = 0;                        // pedido de quadro pendente (0 = nenhum): nunca há dois laços ao mesmo tempo
  function quadro(t) {
    idQuadro = 0; if (parado) return;
    idQuadro = requestAnimationFrame(quadro);
    passo(t);
  }
  function passo(t) {
    const dt = Math.max(0, Math.min(0.1, (t - tAnt) / 1000)); tAnt = t;
    if (!redimensionar()) return;
    if (esp) {                               // espelho do óculos: a câmera persegue a cabeça com suavidade (as poses chegam 15 vezes por segundo)
      camAnim = null; const k = Math.min(1, 14 * dt); cam.position.lerp(esp.p, k); cam.quaternion.slerp(esp.q, k);
      if (Math.abs(cam.fov - esp.fov) > 0.5) { cam.fov = esp.fov; cam.updateProjectionMatrix(); }
    } else if (!vr) {
      if (camAnim) {
        camAnim.k = Math.min(1, camAnim.k + dt * 1.6);
        const s = camAnim.k * camAnim.k * (3 - 2 * camAnim.k);
        cam.position.lerpVectors(camAnim.p0, camAnim.p1, s); ctl.target.lerpVectors(camAnim.t0, camAnim.t1, s);
        if (camAnim.k >= 1) camAnim = null;
      }
      ctl.update();
      if (cam.position.z < ambiente.piso + 0.06) cam.position.z = ambiente.piso + 0.06;       // a câmera não atravessa o piso
    }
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
      if (leg && txt !== legTxt) { legTxt = txt; leg.innerHTML = txt; }
    }
    if (vr) { vr.quadro(dt, t); return; }    // realidade virtual: quem desenha (um olho de cada vez) é a página do celular (vr.js)
    if (querQualidade && composer) {
      cam.layers.disable(CAMADA_ROTULOS); composer.render(dt); cam.layers.enable(CAMADA_ROTULOS);
      // em computador sem placa de vídeo dedicada a oclusão pesa: desliga sozinha se os quadros passarem de ~55 ms
      lento = dt > 0.055 ? lento + 1 : Math.max(0, lento - 1);
      if (lento > 45 && !diag.fixarQualidade) { querQualidade = false; const el = document.getElementById('chkQualidade'); if (el) { el.checked = false; el.title = 'Desligada automaticamente: a placa de vídeo deste computador não deu conta.'; } lembrar('ur5e.qualidade', '0'); }
    } else {
      if (esp) cam.layers.disable(CAMADA_ROTULOS);
      renderer.render(cena, cam);
      cam.layers.enable(CAMADA_ROTULOS);
    }
  }

  // ---------------- o que a tela do PC e a página de realidade virtual usam ----------------
  const vista = {
    canvas,
    /** estado do simulador (o mesmo objeto do evento "estado"); a tela do PC entrega pelo evento ur-estado */
    rapido(e) { estado = e; },
    /** true quando o robô e a cena do processo já foram montados */
    pronto: () => cenaAtual.serie !== -1 && !!document.body.dataset.modelo,
    /** liga ou desliga uma opção da vista sem guardar no navegador: tcp, fabrica, refs, rotulos, qualidade */
    opcao(nome, v) { const o = opcoes[nome]; if (!o) return; o.v = !!v; if (o.el) o.el.checked = !!v; if (o.aoMudar) o.aoMudar(!!v); },
    /** processo e ambiente que estão montados agora */
    geo: () => ({ processo: cenaAtual.processo, nome: cenaAtual.nome, ambiente: ambiente.entorno, piso: ambiente.piso, pontos: cenaAtual.pontos || [] }),
    tres: { THREE, cena, renderer, mundo, paraThree, deThree },
    /** ponta da ferramenta (TCP), no sistema do "mundo" da realidade virtual */
    tcp: () => paraThree(estado ? estado.pose : [0, 0, 0]),
    camPose: () => ({ p: cam.position.toArray(), q: cam.quaternion.toArray(), fov: cam.fov }),
    /** espelho do óculos: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes */
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: cam.position.clone(), alvo: ctl.target.clone(), fov: cam.fov };
      if (!pose) { if (esp && espVolta) { cam.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); cam.fov = espVolta.fov; cam.updateProjectionMatrix(); ctl.update(); } esp = null; ctl.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      ctl.enabled = false; if (novo) { cam.position.copy(esp.p); cam.quaternion.copy(esp.q); }
    },
    /** recurso de aula: mostra no ar o alcance nominal do UR5e (esfera de 850 mm em torno da base, conforme o manual) e o limite dele no tampo da mesa */
    alcance(on) {
      if (on && !gAlcance) {
        gAlcance = new THREE.Group(); gAlcance.position.set(0, 0, 0.1625);            // centro no eixo do ombro (d1 = 162,5 mm acima do tampo)
        const azul = 0x1488d8, R = 0.85;
        const casca = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), new THREE.MeshBasicMaterial({ color: azul, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        const linhas = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(R, 24, 12), 1), new THREE.LineBasicMaterial({ color: azul, transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
        const rm = Math.sqrt(R * R - 0.1625 * 0.1625), noTampo = new THREE.Mesh(new THREE.RingGeometry(rm - 0.006, rm, 96), new THREE.MeshBasicMaterial({ color: azul, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        noTampo.position.z = -0.1625 + 0.0015;                                        // círculo riscado no tampo: até onde a ponta do braço chega na altura da mesa
        gAlcance.add(casca, linhas, noTampo); gAlcance.traverse((o) => { o.userData.semAO = true; o.renderOrder = 3; o.castShadow = false; });
        cena.add(gAlcance);
      }
      if (gAlcance) gAlcance.visible = !!on;
    },
    /** só para teste e foto: parar o laço e avançar quadros na mão */
    parar(on) { parado = !!on; if (!parado && !idQuadro) { tAnt = performance.now(); idQuadro = requestAnimationFrame(quadro); } },
    desenhar(n = 1, ms = 16) { for (let k = 0; k < n; k++) passo(tAnt + ms); },
  };
  // acesso para testes automáticos e diagnóstico (console do navegador), só na tela do PC
  const diag = { THREE, cena, cam, ctl, renderer, robo, ambiente, vista, verDe(p, t) { camAnim = null; cam.position.set(...p); ctl.target.set(...t); ctl.update(); }, fixarQualidade: false };
  idQuadro = requestAnimationFrame(quadro);
  return vista;
}

// tela do PC: a vista nasce sozinha quando a página tem o canvas #c3d
const elPC = document.getElementById('c3d');
export const cenaPC = elPC ? criarCena(elPC) : null;
