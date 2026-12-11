// Estúdio das peças: cada componente sozinho, em 3D, com VISTA EXPLODIDA (as partes se afastam, cada uma com o nome),
// CORTE (a peça é fatiada ao meio e mostra os internos, com as faces cortadas preenchidas) e o funcionamento animado.
// Usa as mesmas peças da bancada (pecas3d.js): o que se vê aqui por dentro é o que está montado lá.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { criarKit } from './kit3d.js';
import { criarPecas } from './pecas3d.js';
import { criarEletrica } from './eletrica3d.js';

const onda = (t, per) => 0.5 - 0.5 * Math.cos((t % per) / per * Math.PI * 2);
const degrau = (t, per) => ((t % per) / per < 0.5 ? 1 : 0);

export function criarEstudio(el, api) {
  const host = el.querySelector('#es3d'), lista = el.querySelector('#esLista'), texto = el.querySelector('#esTexto'), titulo = el.querySelector('#esTitulo');
  const ctl = { explodir: el.querySelector('#esExplodir'), corte: el.querySelector('#esCorte'), nomes: el.querySelector('#esNomes'), anima: el.querySelector('#esAnima'), gira: el.querySelector('#esGira') };
  let pronto = false, cena, camera, renderer, rot, controles, K, PC, EL, raiz, atual = null, modelo = null, t = 0, antes = 0, w = 0, h = 0, rotulos = [], capas = null, aberto = false;
  const plano = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

  // ---------------------------------------------------------------- catálogo do estúdio
  const estadoFalso = (o) => Object.assign({ el: { fonte: true, curto: false, energ: {}, acion: {}, rele: {}, kt: { on: false, ajuste: 2 } }, clp: { on: true, run: true, I: [], Q: [] }, mm: { modo: 'V', texto: '24.0' } }, o);
  const ITENS = [
    { id: 'cil_da', nome: 'Cilindro de dupla ação', sub: 'DSNU Ø20 × 100 mm · ISO 6432', de: ['1A', '2A'], faz: () => PC.cilindro({ curso: 0.1, ponta: 'empurrador', sensores: ['1B1', '1B2'] }), anima: (g, tt) => { const x = onda(tt, 4) * 0.1; g.userData.anima(x, { '1B1': x < 0.004, '1B2': x > 0.096 }); },
      resumo: 'O ar entra por trás e empurra o êmbolo: a haste avança com 189 N a 6 bar. Para recuar, o ar entra pela frente (158 N, porque a haste ocupa parte da área). O ímã do êmbolo aciona os sensores presos por fora.' },
    { id: 'cil_sa', nome: 'Cilindro de simples ação', sub: 'Ø20 × 50 mm · retorno por mola', de: ['3A'], faz: () => PC.cilindro({ curso: 0.05, simples: true, ponta: 'carimbo' }), anima: (g, tt) => g.userData.anima(onda(tt, 3) * 0.05),
      resumo: 'Só tem uma via de ar. O ar avança a haste e comprime a mola; descarregando a via, a mola recua. Gasta menos ar, mas a força útil é menor (a mola desconta) e o curso é curto.' },
    { id: 'v52_sol', nome: 'Válvula 5/2 vias, simples solenoide', sub: 'tipo VUVS-L20 · 21 mm · 700 l/min', de: ['1V1'], faz: () => PC.valvula({ id: '1V1', tipo: 'v52_sol', sol: ['1M1'] }), anima: (g, tt) => { const on = degrau(tt, 3); g.userData.s = (g.userData.s || 0) + (on - (g.userData.s || 0)) * 0.2; g.userData.anima(g.userData.s, { '1M1': !!on }); },
      resumo: '5 vias e 2 posições. Em repouso: 1 → 2 e 4 → 5 (escape). Com 1M1 energizado o piloto empurra o carretel: 1 → 4 e 2 → 3. Tirou o sinal, a mola devolve. É servopilotada: precisa de 2,5 bar na via 1 para comutar.' },
    { id: 'v52_sol2', nome: 'Válvula 5/2 vias, duplo solenoide', sub: 'memória (biestável)', de: ['2V1'], faz: () => PC.valvula({ id: '2V1', tipo: 'v52_sol2', sol: ['2M1', '2M2'] }), anima: (g, tt) => { const f = (tt % 4) / 4, a = f < 0.12, b = f > 0.5 && f < 0.62, alvo = f < 0.5 ? 1 : 0; g.userData.s = (g.userData.s || 0) + (alvo - (g.userData.s || 0)) * 0.2; g.userData.anima(g.userData.s, { '2M1': a, '2M2': b }); },
      resumo: 'Não tem mola. Um pulso em 2M1 leva o carretel para um lado e ele fica lá; um pulso em 2M2 traz de volta. A válvula guarda o último comando, mesmo sem energia. Nunca energize os dois solenoides ao mesmo tempo.' },
    { id: 'v32_sol', nome: 'Válvula 3/2 vias NF, simples solenoide', sub: 'para cilindro de simples ação', de: ['3V1'], faz: () => PC.valvula({ id: '3V1', tipo: 'v32_sol', sol: ['3M1'] }), anima: (g, tt) => { const on = degrau(tt, 3); g.userData.s = (g.userData.s || 0) + (on - (g.userData.s || 0)) * 0.2; g.userData.anima(g.userData.s, { '3M1': !!on }); },
      resumo: 'Normalmente fechada: em repouso a via 1 fica bloqueada e a via 2 descarrega pela 3. Energizada, liga 1 → 2.' },
    { id: 'v52_pil', nome: 'Válvula 5/2 vias, duplo piloto pneumático', sub: 'memória comandada por ar', de: ['4V1'], faz: () => PC.valvula({ id: '4V1', tipo: 'v52_pil' }), anima: (g, tt) => { const alvo = (tt % 4) < 2 ? 1 : 0; g.userData.s = (g.userData.s || 0) + (alvo - (g.userData.s || 0)) * 0.2; g.userData.anima(g.userData.s); },
      resumo: 'Igual à de duplo solenoide, mas quem empurra o carretel é um pulso de ar nas vias 14 e 12 (vindo de um botão pneumático, por exemplo).' },
    { id: 'v32_botao', nome: 'Válvula 3/2 vias NF de botão', sub: 'acionamento manual, retorno por mola', de: ['1S1', '1S2'], faz: () => { const g = PC.valvula({ id: '1S1', tipo: 'v32_botao', cor: 'verde' }); g.rotation.z = -Math.PI / 2; const q = new THREE.Group(); q.add(g); q.userData = g.userData; return q; }, anima: (g, tt) => { const on = degrau(tt, 2.4); g.userData.s = (g.userData.s || 0) + (on - (g.userData.s || 0)) * 0.25; g.userData.anima(g.userData.s); },
      resumo: 'O dedo empurra o carretel e a via 1 passa para a 2. Soltou, a mola fecha e a via 2 descarrega pela 3.' },
    { id: 'fluxo', nome: 'Reguladora de fluxo unidirecional', sub: 'tipo GRLA · controle de velocidade', de: ['1V2', '1V3', '2V2', '2V3'], faz: () => PC.fluxo({ id: '1V2' }), anima: (g, tt) => g.userData.anima(onda(tt, 5) * 100),
      resumo: 'Num sentido o ar passa livre pela retenção; no outro é obrigado a passar pela agulha. Montada estrangulando o ar que SAI do cilindro (regulagem na saída), dá um movimento firme e é a forma mais usada.' },
    { id: 'ou', nome: 'Válvula alternadora (OU)', sub: 'elemento lógico', de: ['0V1'], faz: () => PC.logica({ tipo: 'ou' }), anima: (g, tt) => g.userData.anima(Math.sign(Math.sin(tt * 1.6))), resumo: 'Tem duas entradas e uma saída. O ar de qualquer uma das entradas sai pela via 2 e a esfera impede que ele volte pela outra entrada.' },
    { id: 'e', nome: 'Válvula de simultaneidade (E)', sub: 'elemento lógico', de: ['0V2'], faz: () => PC.logica({ tipo: 'e' }), anima: (g, tt) => g.userData.anima(Math.sign(Math.sin(tt * 1.6))), resumo: 'Só tem ar na saída quando chegam os dois sinais. Usada em comando bimanual simples e em intertravamentos.' },
    { id: 'escape', nome: 'Válvula de escape rápido', sub: 'aumenta a velocidade do cilindro', de: ['0V3'], faz: () => PC.logica({ tipo: 'escape' }), anima: (g, tt) => g.userData.anima(Math.sign(Math.sin(tt * 1.6))), resumo: 'Montada junto do cilindro. Na descarga o ar sai direto para a atmosfera, sem atravessar o tubo e a válvula: o êmbolo anda mais rápido.' },
    { id: 'lubrefil', nome: 'Lubrefil (unidade de conservação)', sub: 'fechamento · filtro regulador · lubrificador', de: ['0Z'], faz: () => PC.lubrefil(), anima: (g, tt) => { const p = 2 + onda(tt, 8) * 5; g.userData.anima({ rede: (tt % 16) < 12 ? p : 0, registro: (tt % 16) < 12, pReg: p, condensado: ((tt / 20) % 1) }); },
      resumo: 'Prepara o ar antes de ele entrar na bancada: a válvula de fechamento corta e descarrega; o filtro tira água e sujeira; o regulador mantém a pressão de trabalho constante; o lubrificador põe uma névoa de óleo no ar.' },
    { id: 'compressor', nome: 'Compressor de parafuso', sub: 'Ingersoll Rand R5.5i · 5,5 kW · 0,85 m³/min a 7,5 bar', de: ['0P'], faz: () => PC.compressor(), anima: (g, tt, dt) => g.userData.anima({ tanque: 6.5 + onda(tt, 20), comp: { estado: (tt % 20) < 10 ? 'carga' : 'alivio', giro: 1, temp: 86, horas: 1284.6, emerg: false, online: 6.5, offline: 7.5 } }, dt),
      resumo: 'Dois rotores helicoidais giram engrenados dentro da carcaça. O ar fica preso entre os lóbulos e é levado para um volume cada vez menor. O óleo veda, lubrifica e tira o calor; depois é separado do ar e resfriado. Em carga a válvula de admissão está aberta; em alívio o motor gira sem comprimir.' },
    { id: 'reservatorio', nome: 'Reservatório de ar', sub: '200 L · vaso de pressão', de: [], faz: () => PC.reservatorio(), anima: (g, tt) => g.userData.anima({ tanque: 6.5 + onda(tt, 20) }), resumo: 'Armazena o ar e estabiliza a pressão da rede. O compressor liga em carga quando a pressão cai a 6,5 bar e alivia em 7,5 bar.' },
    { id: 'distribuidor', nome: 'Bloco distribuidor', sub: '8 saídas com fechamento automático', de: ['0D'], faz: () => PC.distribuidor(), resumo: 'Reparte o ar da rede para os circuitos. Cada saída sem tubo fica fechada sozinha.' },
    { id: 'manometro', nome: 'Manômetro', sub: '0 a 10 bar', de: ['0P1'], faz: () => PC.manometro(), anima: (g, tt) => g.userData.anima(onda(tt, 6) * 8), resumo: 'Mede a pressão manométrica, isto é, a pressão acima da atmosférica.' },
    { id: 'clp', nome: 'S7-1200 em módulo de treinamento', sub: 'CPU 1212C DC/DC/DC · 8 ED / 6 SD', de: ['CLP'], faz: () => EL.clp(), anima: (g, tt) => g.userData.anima(estadoFalso({ clp: { on: true, run: true, I: [degrau(tt, 2), 1, degrau(tt, 3)], Q: [degrau(tt, 2), 0, 0, degrau(tt, 3)] } })), resumo: 'A CPU lê as entradas, executa o programa Ladder e escreve as saídas, tudo a cada ciclo. Entradas de 24 Vcc com o comum 1M; saídas a transistor de 0,5 A alimentadas por 3L+ e 3M.' },
    { id: 'contator', nome: 'Contator WEG CWB9', sub: 'CWB9-11-30C03 com bloco auxiliar frontal BFB-22', de: [], faz: () => EL.contator('K'), anima: (g, tt) => { const on = !!degrau(tt, 2.4); g.userData.anima(estadoFalso({ el: { rele: { K: on }, energ: { K: on } } }), 0.05); }, resumo: 'Contator tripolar com bobina de 24 Vcc: três polos de força, auxiliares 13-14 (NA) e 21-22 (NF), e o bloco frontal BFB-22 com mais 2 NA e 2 NF.' },
    { id: 'rele', nome: 'Módulo de relés', sub: 'K1, K2 e K3 · 2 NA + 1 NF', de: ['K1', 'K2', 'K3'], faz: () => EL.reles(), anima: (g, tt) => { const on = !!degrau(tt, 2.4); g.userData.anima(estadoFalso({ el: { rele: { K1: on }, energ: { K1: on } } })); }, resumo: 'Relé auxiliar: multiplica contatos, faz selo e separa o comando da carga.' },
  ];
  const DE = {}; ITENS.forEach((i) => i.de.forEach((d) => { DE[d] = i.id; }));

  function iniciar() {
    if (pronto) return; pronto = true;
    cena = new THREE.Scene(); cena.background = new THREE.Color(0xf1f2ee);
    camera = new THREE.PerspectiveCamera(32, 1, 0.005, 40);
    renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.localClippingEnabled = true; host.appendChild(renderer.domElement);
    rot = new CSS2DRenderer(); rot.domElement.className = 'p3d-labels'; host.appendChild(rot.domElement);
    controles = new OrbitControls(camera, renderer.domElement); controles.enableDamping = true; controles.dampingFactor = 0.09;
    raiz = new THREE.Group(); cena.add(raiz); K = criarKit(raiz); PC = criarPecas(K); EL = criarEletrica(K, PC); K.ambiente(renderer, cena);
    cena.add(new THREE.HemisphereLight(0xffffff, 0x9a9f9a, 0.75)); const l1 = new THREE.DirectionalLight(0xffffff, 1.9); l1.position.set(1.5, 3, 2.5); const l2 = new THREE.DirectionalLight(0xdfe8ff, 0.7); l2.position.set(-2, 1, 1.5); cena.add(l1, l2);
    lista.innerHTML = ITENS.map((i) => `<button data-id="${i.id}"><b>${i.nome}</b><small>${i.sub}</small></button>`).join('');
    lista.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) abrir(b.dataset.id); });
    ctl.explodir.addEventListener('input', explodir); ctl.corte.addEventListener('change', cortar); ctl.nomes.addEventListener('change', () => rotulos.forEach((r) => { r.visible = ctl.nomes.checked; }));
    new ResizeObserver(tamanho).observe(host); requestAnimationFrame(quadro);
  }
  function tamanho() { const nw = host.clientWidth, nh = host.clientHeight; if (!nw || !nh) return; w = nw; h = nh; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); rot.setSize(w, h); }
  function limpar() { rotulos.forEach((r) => { r.element.remove(); r.parent && r.parent.remove(r); }); rotulos = []; if (modelo) { raiz.remove(modelo); modelo.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } if (capas) { cena.remove(capas); capas = null; } modelo = null; }

  function abrir(id) {
    iniciar(); const item = ITENS.find((i) => i.id === id) || ITENS[0]; atual = item; limpar(); t = 0;
    lista.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.id === item.id)); titulo.textContent = `${item.nome} · ${item.sub}`;
    modelo = item.faz(); raiz.add(modelo); modelo.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(modelo), c = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3());
    modelo.position.sub(c); modelo.updateMatrixWorld(true); modelo.userData.raio = tam.length() / 2;
    { const guarda = modelo.userData.partes.map((p) => p.position.clone()); modelo.userData.partes.forEach((p) => p.position.copy(p.userData.base).add(p.userData.parte.exp)); modelo.updateMatrixWorld(true); modelo.userData.raioExp = new THREE.Box3().setFromObject(modelo).getSize(new THREE.Vector3()).length() / 2; modelo.userData.partes.forEach((p, i) => p.position.copy(guarda[i])); modelo.updateMatrixWorld(true); }
    plano.constant = modelo.position.z + 1e-5;
    const r = modelo.userData.raio; camera.near = r * 0.02; camera.far = r * 60; camera.updateProjectionMatrix(); camera.position.set(r * 1.3, r * 1.0, r * 3.1); controles.target.set(0, 0, 0); controles.minDistance = r * 0.5; controles.maxDistance = r * 30; controles.update(); modelo.userData.dist = camera.position.length();
    // nomes das partes
    for (const p of modelo.userData.partes || []) { const e = document.createElement('div'); e.className = 'rotulo parte'; e.textContent = p.userData.parte.nome; const o = new CSS2DObject(e), b = new THREE.Box3().setFromObject(p), bc = b.getCenter(new THREE.Vector3()); p.worldToLocal(bc); o.position.copy(bc); o.position.y += (b.max.y - b.min.y) / 2 + r * 0.03; p.add(o); o.visible = ctl.nomes.checked; rotulos.push(o); }
    texto.innerHTML = `<h3>${item.nome}</h3><p class="resumo">${item.resumo || ''}</p><h3>Partes</h3>` + (modelo.userData.partes || []).map((p) => `<div class="parte-item"><b>${p.userData.parte.nome}</b>${p.userData.parte.texto ? `<p>${p.userData.parte.texto}</p>` : ''}</div>`).join('');
    ctl.explodir.value = 0; explodir(); cortar(); tamanho();
  }
  function explodir() { if (!modelo) return; const f = ctl.explodir.value / 100; for (const p of modelo.userData.partes || []) p.position.copy(p.userData.base).addScaledVector(p.userData.parte.exp, f);
    camera.position.sub(controles.target).setLength(modelo.userData.dist * (1 + f * (modelo.userData.raioExp / modelo.userData.raio - 1) * 0.85)).add(controles.target); }

  /** Corte: plano z = 0 do mundo; as faces cortadas são preenchidas com a técnica de estêncil (uma capa por sólido). */
  function cortar() {
    if (!modelo) return; const on = ctl.corte.checked; if (capas) { cena.remove(capas); capas = null; }
    modelo.traverse((o) => { if (o.userData.estencil) o.visible = false; });
    const mats = new Set(); modelo.traverse((o) => { if (o.isMesh && !o.userData.estencil) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => mats.add(mt)); });
    mats.forEach((mt) => { mt.clippingPlanes = on ? [plano] : null; mt.clipShadows = true; mt.needsUpdate = true; });
    if (!on) return;
    if (ctl.gira.checked) { ctl.gira.checked = false; } modelo.rotation.y = 0; { const d = camera.position.distanceTo(controles.target); camera.position.set(d * 0.18, d * 0.22, d * 0.96).add(controles.target); }
    capas = new THREE.Group(); capas.position.z = plano.constant; cena.add(capas); let n = 0; const R = modelo.userData.raio * 4;
    const solidos = []; modelo.traverse((o) => { if (!o.isMesh || o.userData.estencil || o.userData.semCorte || Array.isArray(o.material) || o.material.transparent || o.material.isMeshBasicMaterial) return; const tp = o.geometry.type; if (/Plane|Circle|Ring|Tube|Torus/.test(tp)) return; solidos.push(o); });
    for (const o of solidos) {
      n++;
      if (!o.userData.temEstencil) { o.userData.temEstencil = true;
        for (const [lado, op] of [[THREE.BackSide, THREE.IncrementWrapStencilOp], [THREE.FrontSide, THREE.DecrementWrapStencilOp]]) { const mt = new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, side: lado, clippingPlanes: [plano], stencilFail: op, stencilZFail: op, stencilZPass: op }); const s = new THREE.Mesh(o.geometry, mt); s.userData.estencil = true; o.add(s); } }
      o.children.forEach((s) => { if (s.userData.estencil) { s.visible = true; s.renderOrder = n; } });
      const cm = new THREE.MeshStandardMaterial({ color: o.material.color.clone().multiplyScalar(0.82), metalness: Math.min(0.5, o.material.metalness || 0), roughness: 0.6, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp });
      const capa = new THREE.Mesh(new THREE.PlaneGeometry(R, R), cm); capa.renderOrder = n + 0.1; capa.onAfterRender = (rr) => rr.clearStencil(); capas.add(capa);
    }
  }

  function quadro() {
    requestAnimationFrame(quadro); if (!aberto || !w || parado) return; const agora = performance.now(); passo(Math.min(0.1, (agora - antes) / 1000)); antes = agora;
  }
  let parado = false;
  function passo(dt) {
    if (modelo) { if (ctl.anima.checked) { t += dt; if (atual.anima) atual.anima(modelo, t, dt); } if (ctl.gira.checked && !ctl.corte.checked) modelo.rotation.y += dt * 0.25; explodirMoveis(); }
    controles.update(); renderer.render(cena, camera); rot.render(cena, camera);
  }
  /** Partes que se movem no funcionamento (carretel) somam a explosão ao movimento. */
  function explodirMoveis() { const f = ctl.explodir.value / 100; for (const p of modelo.userData.partes || []) { if (p.userData.parte.nome === 'Carretel') { p.position.y = p.userData.base.y + p.userData.parte.exp.y * f; } } }

  el.querySelector('#esFechar').addEventListener('click', () => fechar());
  function fechar() { aberto = false; el.hidden = true; }
  return {
    abrir(compOuItem) { el.hidden = false; aberto = true; antes = performance.now(); iniciar(); abrir(DE[compOuItem] || compOuItem || (atual && atual.id) || 'cil_da'); },
    fechar, tem: (comp) => !!DE[comp], temItem: (i) => ITENS.some((q) => q.id === i),
    /** Para gerar figuras: para o laço e desenha só os quadros pedidos (n quadros de dt segundos). */
    foto(n = 2, dt = 0.05) { parado = true; for (let i = 0; i < n; i++) passo(dt); },
  };
}
