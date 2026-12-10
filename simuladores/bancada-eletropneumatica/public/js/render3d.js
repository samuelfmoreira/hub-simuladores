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
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // Desempenho: (1) a resolução interna acompanha o computador: se o ritmo cai, o desenho passa a ser feito com menos pontos
  // (80 %, depois 64 %) antes de qualquer outra coisa; (2) as sombras só são refeitas quando algo se mexe, e no máximo
  // 30 vezes por segundo; (3) a oclusão de ambiente é calculada em meia resolução.
  const robo = !!navigator.webdriver && !/[?&]ritmo/.test(location.search);                             // testes automáticos: sem ajuste de resolução, para os prints saírem iguais
  let escala = 1; const pontos = () => Math.min(window.devicePixelRatio || 1, 1.5) * escala;
  renderer.setPixelRatio(pontos());
  renderer.shadowMap.autoUpdate = false; let sombraPedida = true, tSombra = 0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opt.exposicao || 1;
  host.appendChild(renderer.domElement);

  let modo = preferenciaImagem(), alta = modo !== 'leve', composer = null, w = 0, h = 0, lentos = 0, medidos = 0, antes = 0, soma = 0;
  function montar() {
    const alvo = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, alvo);
    composer.addPass(new RenderPass(cena, camera));
    const ao = new GTAOPass(cena, camera, 8, 8, undefined,
      { radius: opt.raioAO || 0.07, distanceExponent: 1.3, thickness: 1.2, scale: 1.2, samples: 8, screenSpaceRadius: false },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    ao.blendIntensity = opt.forcaAO || 0.9;
    { const inteiro = ao.setSize.bind(ao); ao.setSize = (W, H) => inteiro(Math.ceil(W / 2), Math.ceil(H / 2)); }      // meia resolução: quatro vezes menos pontos para calcular
    // feixes de luz, vidro, campos de detecção e impressos (logotipos, textos tampografados) não fazem sombra de contato
    const esconder = ao.overrideVisibility.bind(ao);
    ao.overrideVisibility = function () { esconder(); cena.traverse((o) => { if (o.isMesh && o.visible && o.material && (o.material.depthWrite === false || o.material.blending === THREE.AdditiveBlending || (o.material.transparent && o.material.polygonOffset))) { this._visibilityCache.set(o, true); o.visible = false; } }); };
    composer.addPass(ao); composer.addPass(new OutputPass());
    if (w) composer.setSize(w, h);
  }
  function tamanho(nw, nh) { w = nw; h = nh; renderer.setPixelRatio(pontos()); renderer.setSize(w, h); if (composer) { composer.setPixelRatio(pontos()); composer.setSize(w, h); } }
  /** Pede para refazer as sombras (algo se mexeu na cena). */
  function sombra() { sombraPedida = true; }
  /** Mede o ritmo. Lento por mais de um segundo: primeiro desenha com menos pontos; se não bastar, no automático, desliga a oclusão. */
  function medir(agora) {
    const dt = agora - antes; antes = agora; if (!(dt > 0 && dt < 500)) return; medidos++; soma += dt; if (dt > 30) lentos++;
    if (medidos < 50 && !(soma > 2500 && medidos >= 8)) return; const lento = lentos > medidos * 0.7; medidos = lentos = soma = 0; if (!lento || robo) return;
    if (escala > 0.7 && modo !== 'alta') { escala = escala > 0.9 ? 0.8 : 0.64; if (w) tamanho(w, h); }
    else if (alta && modo === 'auto') { alta = false; if (opt.aoCair) opt.aoCair(); }
  }
  /** Desenha um quadro. ocioso = true quando é só um quadro de manutenção (não entra na medida de ritmo). */
  function desenhar(ocioso) {
    const agora = performance.now();
    if ((sombraPedida && agora - tSombra > 30) || agora - tSombra > 600) { renderer.shadowMap.needsUpdate = true; tSombra = agora; sombraPedida = false; }
    if (alta) { if (!composer) montar(); composer.render(); } else renderer.render(cena, camera);
    if (ocioso) antes = 0; else medir(agora);
  }
  function imagem(v) { modo = v; alta = v !== 'leve'; medidos = lentos = 0; antes = 0; escala = 1; if (w) tamanho(w, h); sombraPedida = true; }
  renderer.domElement.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => { composer = null; if (opt.aoRestaurar) opt.aoRestaurar(); });
  return { renderer, tamanho, desenhar, imagem, sombra, alta: () => alta, escala: () => escala };
}
