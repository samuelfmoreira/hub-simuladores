// Renderizador comum da bancada e do estúdio do sensor. Na imagem "alta" passa a cena por oclusão de ambiente (a
// sombra de contato nos cantos e frestas, que dá peso às peças); na "leve" desenha direto, para placas de vídeo fracas.
// No modo automático começa em alta e cai sozinho para leve se o computador não der conta.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function preferenciaImagem() { try { return localStorage.getItem('bs.imagem') || 'auto'; } catch (e) { return 'auto'; } }
export function gravarPreferenciaImagem(v) { try { localStorage.setItem('bs.imagem', v); } catch (e) { /* sem armazenamento: vale só nesta sessão */ } }

export function criarRender(host, cena, camera, opt = {}) {
  // opt.vr: a página do celular (realidade virtual) usa a mesma cena; lá não há oclusão nem ajuste de resolução, e quem desenha é o vr.js
  const VR = opt.vr || null, renderer = new THREE.WebGLRenderer({ antialias: !(VR && VR.leve), powerPreference: 'high-performance' });
  // Desempenho: (1) a resolução interna acompanha o computador: se o ritmo cai, o desenho passa a ser feito com menos pontos
  // (85 %, depois 72 %) antes de qualquer outra coisa; (2) as sombras só são refeitas quando algo se mexe, e no máximo
  // 30 vezes por segundo; (3) a oclusão de ambiente é calculada em meia resolução.
  const robo = !!navigator.webdriver && !/[?&]ritmo/.test(location.search);                             // testes automáticos: sem ajuste de resolução, para os prints saírem iguais
  // (4) parou de mexer, sai um quadro caprichado: resolução cheia (ou um pouco acima, para alisar as beiradas) e sombra de contato fina. A imagem parada fica sempre nítida.
  let escala = 1, fino = 0.5, repouso = false;
  const pontos = () => { if (VR) return VR.pixelRatio || 1; const d = window.devicePixelRatio || 1; return repouso ? (escala > 0.9 ? Math.min(Math.max(d, alta ? 1.5 : 1.25), 2) : Math.min(d, 1.5)) : Math.min(d, 1.5) * escala; };
  renderer.shadowMap.autoUpdate = false; let sombraPedida = true, tSombra = 0;
  renderer.shadowMap.enabled = !(VR && VR.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opt.exposicao || 1;
  host.appendChild(renderer.domElement);

  let modo = VR ? 'leve' : preferenciaImagem(), alta = modo !== 'leve', composer = null, w = 0, h = 0, lentos = 0, medidos = 0, antes = 0, soma = 0;
  renderer.setPixelRatio(pontos());
  function montar() {
    const alvo = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, alvo);
    composer.addPass(new RenderPass(cena, camera));
    const ao = new GTAOPass(cena, camera, 8, 8, undefined,
      { radius: opt.raioAO || 0.07, distanceExponent: 1.3, thickness: 1.2, scale: 1.2, samples: 8, screenSpaceRadius: false },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    ao.blendIntensity = opt.forcaAO || 0.9;
    { const inteiro = ao.setSize.bind(ao); ao.setSize = (W, H) => inteiro(Math.ceil(W * fino), Math.ceil(H * fino)); }      // meia resolução em movimento: quatro vezes menos pontos para calcular
    // feixes de luz, vidro, campos de detecção e impressos (logotipos, textos tampografados) não fazem sombra de contato
    const esconder = ao.overrideVisibility.bind(ao);
    ao.overrideVisibility = function () { esconder(); cena.traverse((o) => { if (o.isMesh && o.visible && o.material && (o.material.depthWrite === false || o.material.blending === THREE.AdditiveBlending || (o.material.transparent && o.material.polygonOffset))) { this._visibilityCache.set(o, true); o.visible = false; } }); };
    composer.addPass(ao); composer.addPass(new OutputPass());
    if (w) composer.setSize(w, h);
  }
  function tamanho(nw, nh) { w = nw; h = nh; renderer.setPixelRatio(pontos()); renderer.setSize(w, h); if (composer) { composer.setPixelRatio(pontos()); composer.setSize(w, h); } }
  function descansar(v) { if (v === repouso || (v && robo && modo !== 'alta')) return; repouso = v; fino = v ? 0.75 : 0.5; if (w) tamanho(w, h); }
  /** Plano de corte da frente conforme a distância do que se olha: fixo e perto demais, as superfícies quase encostadas piscavam quando vistas de longe. */
  function planos(alvo) { if (!alvo) return; const n = Math.max(opt.perto || 0.002, Math.min(0.12, camera.position.distanceTo(alvo) * 0.05)); if (Math.abs(n / camera.near - 1) > 0.12) { camera.near = n; camera.updateProjectionMatrix(); } }
  /** Pede para refazer as sombras (algo se mexeu na cena). */
  function sombra() { sombraPedida = true; }
  /** Mede o ritmo. Lento por mais de um segundo: primeiro desenha com menos pontos; se não bastar, no automático, desliga a oclusão. */
  function medir(agora) {
    const dt = agora - antes; antes = agora; if (!(dt > 0 && dt < 500)) return; medidos++; soma += dt; if (dt > 30) lentos++;
    if (medidos < 50 && !(soma > 2500 && medidos >= 8)) return; const lento = lentos > medidos * 0.7; medidos = lentos = soma = 0; if (!lento || robo) return;
    if (escala > 0.75 && modo !== 'alta') { escala = escala > 0.9 ? 0.85 : 0.72; if (w) tamanho(w, h); }
    else if (alta && modo === 'auto') { alta = false; if (opt.aoCair) opt.aoCair(); }
  }
  /** Desenha um quadro. ocioso = true quando é só um quadro de manutenção (não entra na medida de ritmo). */
  function desenhar(ocioso) {
    const agora = performance.now(); descansar(!!ocioso); planos(opt.alvo && opt.alvo()); prepararSombra(agora);
    if (alta) { if (!composer) montar(); composer.render(); } else renderer.render(cena, camera);
    if (ocioso) antes = 0; else medir(agora);
  }
  /** Marca a sombra para ser refeita no próximo desenho, se algo se mexeu (no máximo 30 vezes por segundo; uma de segurança a cada 0,6 s). */
  function prepararSombra(agora = performance.now()) { if ((sombraPedida && agora - tSombra > 30) || agora - tSombra > 600) { renderer.shadowMap.needsUpdate = true; tSombra = agora; sombraPedida = false; } }
  function imagem(v) { if (VR) return; modo = v; alta = v !== 'leve'; medidos = lentos = 0; antes = 0; escala = 1; if (w) tamanho(w, h); sombraPedida = true; }
  renderer.domElement.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => { composer = null; if (opt.aoRestaurar) opt.aoRestaurar(); });
  return { renderer, tamanho, desenhar, imagem, sombra, prepararSombra, alta: () => alta, escala: () => escala };
}
