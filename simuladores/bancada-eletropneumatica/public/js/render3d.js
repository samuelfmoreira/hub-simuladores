// Renderizador comum da bancada e do estúdio do sensor. Na imagem "alta" passa a cena por oclusão de ambiente (a
// sombra de contato nos cantos e frestas, que dá peso às peças); na "leve" desenha direto, para placas de vídeo fracas.
// No modo automático começa em alta e cai sozinho para leve se o computador não der conta.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function preferenciaImagem() { try { return localStorage.getItem('ep.imagem') || 'auto'; } catch (e) { return 'auto'; } }
export function gravarPreferenciaImagem(v) { try { localStorage.setItem('ep.imagem', v); } catch (e) { /* sem armazenamento: vale só nesta sessão */ } }

export function criarRender(host, cena, camera, opt = {}) {
  const rv = opt.vr || null;                             /* realidade virtual (celular no óculos): quem escolhe a resolução é a página do celular, e não há oclusão de ambiente */
  const renderer = new THREE.WebGLRenderer({ antialias: !(rv && rv.leve), powerPreference: 'high-performance' });
  // Imagem estável em primeiro lugar: a cena é sempre desenhada na resolução cheia da tela, de perto ou de longe, com a
  // câmera parada ou em movimento. Nada muda sozinho de um quadro para o outro (trocar de resolução ou de efeito no meio
  // do uso aparece como uma piscada). A única exceção, no modo automático: se o computador ficar abaixo de ~24 quadros
  // por segundo em duas medidas seguidas, a oclusão de ambiente é desligada UMA vez, com aviso na tela.
  // O que deixa a cena leve: (a) as sombras só são refeitas quando algo se mexe, e no máximo 30 vezes por segundo; (b) a
  // oclusão é calculada em meia resolução e deixa de fora as peças que estão com menos de 5 pontos na tela.
  const robo = !!navigator.webdriver && !/[?&]ritmo/.test(location.search);                             // testes automáticos: sem ajuste, para os prints saírem iguais
  const cheia = () => (rv ? rv.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  let nSombras = 0, lentas = 0; const nasceu = performance.now();
  renderer.setPixelRatio(cheia());
  renderer.shadowMap.autoUpdate = false; let sombraPedida = true, tSombra = 0;
  renderer.shadowMap.enabled = !(rv && rv.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opt.exposicao || 1;
  host.appendChild(renderer.domElement);

  let modo = rv ? 'leve' : preferenciaImagem(), alta = modo !== 'leve', composer = null, w = 0, h = 0, antes = 0;
  const J = { n: 0, lentos: 0, soma: 0 }, raios = new WeakMap();
  function montar() {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 })); composer.setPixelRatio(cheia());
    composer.addPass(new RenderPass(cena, camera));
    const ao = new GTAOPass(cena, camera, 8, 8, undefined,
      { radius: opt.raioAO || 0.07, distanceExponent: 1.3, thickness: 1.2, scale: 1.2, samples: 8, screenSpaceRadius: false },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    ao.blendIntensity = opt.forcaAO || 0.9;
    { const inteiro = ao.setSize.bind(ao); ao.setSize = (W, H) => inteiro(Math.ceil(W / 2), Math.ceil(H / 2)); }      // meia resolução: quatro vezes menos pontos para calcular
    // Ficam fora da sombra de contato: feixes de luz, vidro, campos de detecção e impressos (logotipos, textos tampografados);
    // e as peças miúdas que, na distância em que estão, ocupam menos de 5 pontos da tela (não dá para ver a diferença).
    const esconder = ao.overrideVisibility.bind(ao);
    ao.overrideVisibility = function () {
      esconder(); const foco = h / (2 * Math.tan(camera.fov * Math.PI / 360)), c = camera.position;
      cena.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.material) return; const mt = o.material; let fora = mt.depthWrite === false || mt.blending === THREE.AdditiveBlending || (mt.transparent && mt.polygonOffset);
        if (!fora) { let r = raios.get(o); const e = o.matrixWorld.elements;
          if (r === undefined) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); r = g.boundingSphere.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); raios.set(o, r); }
          if (r < 0.012) fora = r * foco < 2.5 * Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z); }
        if (fora) { this._visibilityCache.set(o, true); o.visible = false; }
      });
    };
    composer.addPass(ao); composer.addPass(new OutputPass());
    if (w) composer.setSize(w, h);
  }
  function tamanho(nw, nh) { w = nw; h = nh; renderer.setPixelRatio(cheia()); renderer.setSize(w, h); if (composer) { composer.setPixelRatio(cheia()); composer.setSize(w, h); } }
  /** Pede para refazer as sombras (algo se mexeu na cena). */
  function sombra() { sombraPedida = true; }
  /** Mede o ritmo. Só serve para uma decisão, no modo automático: desligar a oclusão, uma vez, se o computador não der conta. */
  function medir(agora) {
    const dt = agora - antes; antes = agora; if (!(dt > 0 && dt < 1500) || agora - nasceu < 8000) return;       // os primeiros segundos não contam: a cena ainda está sendo montada
    J.n++; J.soma += dt; if (dt > 42) J.lentos++;
    if (J.n < 40 && !(J.soma > 2500 && J.n >= 8)) return; const lento = J.lentos > J.n * 0.7; J.n = J.lentos = J.soma = 0;
    if (robo || modo !== 'auto' || !alta) return;
    if (!lento) lentas = 0; else if (++lentas >= 2) { alta = false; if (opt.aoCair) opt.aoCair(); }
  }
  /** Marca as sombras para serem refeitas no próximo desenho, se algo se mexeu (ou a cada 600 ms, por garantia). */
  function sombrear(agora = performance.now()) { if ((sombraPedida && agora - tSombra > 30) || agora - tSombra > 600) { renderer.shadowMap.needsUpdate = true; tSombra = agora; sombraPedida = false; nSombras++; } }
  /** Desenha um quadro. ocioso = true quando é só um quadro de manutenção (não entra na medida de ritmo). */
  function desenhar(ocioso) {
    const agora = performance.now();
    sombrear(agora);
    if (alta) { if (!composer) montar(); composer.render(); } else renderer.render(cena, camera);
    if (ocioso) antes = 0; else medir(agora);
  }
  function imagem(v) { if (rv) return; modo = v; alta = v !== 'leve'; J.n = J.lentos = J.soma = 0; lentas = 0; antes = 0; if (w) tamanho(w, h); sombraPedida = true; }
  renderer.domElement.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => { composer = null; if (opt.aoRestaurar) opt.aoRestaurar(); });
  return { renderer, tamanho, desenhar, imagem, sombra, sombrear, alta: () => alta, escala: () => renderer.getPixelRatio() / cheia(), sombras: () => nSombras, ritmo: () => ({ ...J, lentas, robo, modo, alta }) };
}
