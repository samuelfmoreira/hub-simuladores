/**
 * Cena 3D do Processo com visão — versão repaginada (visual realista de fábrica).
 * Só DESENHA: toda a física vem do servidor (evento 'estado'). A interface pública é a mesma da versão anterior:
 *   new Cena3D(container, canvasVisao, geometria) · atualizar(est) · flash() · atualizarTexturaVisao()
 *   mostrarRotulos(ver) · definirVista(nome)
 * As medidas da planta (G) vêm do servidor e não mudam: esteira de 12 m, topo a 1,0 m, robô com elos de 1,1 m.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const VISTAS = {
  geral: { pos: [0.6, 7.2, 14.8], alvo: [1.1, 0.6, -0.9] },
  entrada: { pos: [-8.6, 2.9, 3.9], alvo: [-5.0, 1.2, -0.2] },
  inspecao: { pos: [-2.4, 2.9, 3.9], alvo: [0.3, 1.35, -0.4] },
  robo: { pos: [3.4, 3.0, 3.4], alvo: [6.6, 1.2, -1.1] },
  topo: { pos: [0.8, 15, 0.6], alvo: [0.8, 0, -0.6] },
};

// ------------------------------------------------------------------ materiais
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
function texRuido(base, var_, tam = 256, pontos = 6000, extra) {
  const cv = document.createElement('canvas'); cv.width = cv.height = tam;
  const c = cv.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, tam, tam);
  for (let i = 0; i < pontos; i++) {
    const v = (Math.random() - 0.5) * var_;
    c.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    c.fillRect(Math.random() * tam, Math.random() * tam, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  if (extra) extra(c, tam);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function texTexto(linhas, { w = 512, h = 128, fundo = '#e9ecef', cor = '#1b1f24', fonte = 'bold 54px Arial', borda = '#9aa1a8' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = fundo; c.fillRect(0, 0, w, h);
  c.strokeStyle = borda; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  c.fillStyle = cor; c.textAlign = 'center'; c.textBaseline = 'middle';
  const ls = [].concat(linhas);
  ls.forEach((l, i) => { c.font = i === 0 ? fonte : fonte.replace(/\d+px/, (m) => Math.round(parseInt(m, 10) * 0.6) + 'px'); c.fillText(l, w / 2, h * (i + 0.5) / ls.length + (ls.length > 1 ? 0 : 2)); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const M = {
  aluminio: std({ color: 0xc9ced3, metalness: 0.85, roughness: 0.38 }),
  aluminioEsc: std({ color: 0x9ea5ad, metalness: 0.85, roughness: 0.42 }),
  inox: std({ color: 0xd6dade, metalness: 0.95, roughness: 0.22 }),
  aco: std({ color: 0x8e959d, metalness: 0.9, roughness: 0.3 }),
  cromo: std({ color: 0xf2f4f6, metalness: 1, roughness: 0.08 }),
  grafite: std({ color: 0x2e333a, metalness: 0.35, roughness: 0.55 }),
  cinzaRobo: std({ color: 0x3b4048, metalness: 0.3, roughness: 0.5 }),
  preto: std({ color: 0x141619, metalness: 0.25, roughness: 0.55 }),
  borracha: std({ color: 0x0c0d0f, roughness: 0.92 }),
  azulWeg: std({ color: 0x1f5fb4, metalness: 0.35, roughness: 0.42 }),
  azulPneu: std({ color: 0x1d4ed8, metalness: 0.3, roughness: 0.45 }),
  laranja: phys({ color: 0xec6a1b, metalness: 0.15, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
  painel: std({ color: 0xd9dbd6, metalness: 0.2, roughness: 0.62 }),
  peca: std({ color: 0xe1e5ea, metalness: 0.95, roughness: 0.22 }),
  plasticoVermelho: std({ color: 0xb4232a, metalness: 0.05, roughness: 0.62 }),
  plasticoVerde: std({ color: 0x23794a, metalness: 0.05, roughness: 0.62 }),
  amarelo: std({ color: 0xf2c200, metalness: 0.1, roughness: 0.55 }),
  vidro: phys({ color: 0xcfe0ea, metalness: 0, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.22, depthWrite: false }),
  tuboAzul: std({ color: 0x2563eb, roughness: 0.5 }),
  tuboPreto: std({ color: 0x1a1d21, roughness: 0.6 }),
};
const lampadaMat = (cor, transl = true) => std({ color: new THREE.Color(cor).multiplyScalar(0.35), emissive: cor, emissiveIntensity: 0, roughness: 0.25, transparent: transl, opacity: 0.92 });

function caixa(w, h, d, mat, x = 0, y = 0, z = 0, sombra = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true;
  return m;
}
function rcaixa(w, h, d, r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cilindro(r, h, mat, eixo = 'y', seg = 32, r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, h, seg);
  if (eixo === 'z') g.rotateX(Math.PI / 2);
  if (eixo === 'x') g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function tubo(pontos, raio, mat, seg = 64) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, seg, raio, 8), mat);
  m.castShadow = true; return m;
}
function torno(perfil, mat, seg = 40) {   // perfil: [[raio, y], ...]
  const m = new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
  m.castShadow = true; m.receiveShadow = true; return m;
}
// perfil de alumínio estrutural (seção com canais em T), extrudado ao longo de X
function geoPerfil(largZ, altY, comp, canais = 2) {
  const s = new THREE.Shape(), a = largZ / 2, b = altY / 2, cw = 0.012, cd = 0.01;
  s.moveTo(-a, -b); s.lineTo(a, -b);
  // lado +z com canais
  const passo = altY / canais;
  for (let i = 0; i < canais; i++) {
    const yc = -b + passo * (i + 0.5);
    s.lineTo(a, yc - cw / 2); s.lineTo(a - cd, yc - cw / 2); s.lineTo(a - cd, yc + cw / 2); s.lineTo(a, yc + cw / 2);
  }
  s.lineTo(a, b); s.lineTo(-a, b);
  for (let i = canais - 1; i >= 0; i--) {
    const yc = -b + passo * (i + 0.5);
    s.lineTo(-a, yc + cw / 2); s.lineTo(-a + cd, yc + cw / 2); s.lineTo(-a + cd, yc - cw / 2); s.lineTo(-a, yc - cw / 2);
  }
  s.lineTo(-a, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: comp, bevelEnabled: false });
  g.rotateY(Math.PI / 2);   // extrusão ao longo de +X
  g.translate(-comp / 2, 0, 0);
  return g;
}
function perfilX(largZ, altY, comp, mat, x, y, z, canais = 2) {
  const m = new THREE.Mesh(geoPerfil(largZ, altY, comp, canais), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function coluna(lado, alt, mat, x, y0, z) {   // perfil quadrado vertical com canais
  const m = new THREE.Mesh(geoPerfil(lado, lado, alt, 1), mat);
  m.rotation.z = Math.PI / 2; m.position.set(x, y0 + alt / 2, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function peNivelador(x, z, alt = 0.06) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(cilindro(0.045, 0.018, M.borracha, 'y', 24).translateY(0.009));
  g.add(cilindro(0.04, 0.012, M.aco, 'y', 6).translateY(0.024));
  g.add(cilindro(0.009, alt, M.cromo, 'y', 10).translateY(0.03 + alt / 2));
  g.add(cilindro(0.016, 0.01, M.aco, 'y', 6).translateY(0.05));
  return g;
}

export class Cena3D {
  /**
   * @param vr  só a página do celular passa (realidade virtual): { leve, pixelRatio, quadro(dt, t) }.
   *            Com ele, a cena anima tudo igual, mas quem desenha (um olho de cada vez) é o vr.js, no lugar do desenho normal.
   */
  constructor(container, canvasVisao, G, vr = null) {
    this.G = G;
    this.vr = vr;
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve) });
    this.renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !(vr && vr.leve);
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.rotulosRenderer = new CSS2DRenderer();
    this.rotulosRenderer.domElement.className = 'camada-rotulos';
    container.appendChild(this.rotulosRenderer.domElement);
    if (vr) this.rotulosRenderer.domElement.style.display = 'none';   // no óculos os rótulos HTML não aparecem (as etiquetas de lá são feitas no vr.js)

    this.scene = new THREE.Scene();
    const ceu = 0xdfe3e1;
    this.scene.background = new THREE.Color(ceu);
    this.scene.fog = new THREE.Fog(ceu, 28, 62);
    this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    this.camera.position.set(...VISTAS.geral.pos);
    this.controles = new OrbitControls(this.camera, this.renderer.domElement);
    this.controles.target.set(...VISTAS.geral.alvo);
    this.controles.enableDamping = true;
    this.controles.maxPolarAngle = Math.PI * 0.48;
    this.controles.minDistance = 1.2;
    this.controles.maxDistance = 32;
    this.controles.enabled = !vr;                                      // no óculos quem manda na câmera é a cabeça
    this.esp = null; this.espVolta = null;                             // espelho do óculos na tela do PC
    this.caronaId = null;                                              // peça que a "carona" do óculos acompanha

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7d827d, 0.7));
    const sol = new THREE.DirectionalLight(0xfff8ee, 2.1);
    sol.position.set(6, 14, 9);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, near: 1, far: 45 });
    sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.02;
    this.scene.add(sol);
    const preenchimento = new THREE.DirectionalLight(0xe8f0ff, 0.45);
    preenchimento.position.set(-8, 6, -6);
    this.scene.add(preenchimento);

    this.pecas = new Map();
    this.geoPecas = new Map();
    this.correiaVis = 0; this.correiaAlvo = null;
    this.cilVis = 0; this.cilAlvo = 0;
    this.toolVis = new THREE.Vector3(G.ROBO_HOME.x, G.ROBO_HOME.y, G.ROBO_HOME.z);
    this.toolAlvo = this.toolVis.clone();
    this.flashNivel = 0;
    this.transicao = null;

    this._galpao();
    this._esteira();
    this._motorredutor();
    this._alimentador();
    this.sensores = {
      S1_ENTRADA: this._sensor(G.X_S1, 'S1 · Entrada'),
      S2_INSPECAO: this._sensor(G.X_S2, 'S2 · Inspeção'),
      S3_SAIDA: this._sensor(G.X_S3, 'S3 · Saída'),
    };
    this._estacaoVisao(canvasVisao);
    this._painelEletrico(canvasVisao);
    this._cilindro();
    this._refugo();
    this._robo();
    this._caixaOk();
    this._cabos();
    this._predio();
    this._campoVisao();

    new ResizeObserver(() => this._redimensionar()).observe(container);
    this._redimensionar();
    this.relogio = new THREE.Timer();
    this.carregou = true;
    this.renderer.setAnimationLoop(() => this._quadro());
  }

  // ================================================================== realidade virtual: o que a página do celular e o espelho usam
  /** a cena está montada (não há modelo carregado depois): libera o botão Entrar do celular */
  pronto() { return !!this.carregou; }
  /** pausa ou retoma o laço de desenho (só para teste e foto) */
  parar(sim) { this.parado = !!sim; this.renderer.setAnimationLoop(sim ? null : () => this._quadro()); }
  /** avança n quadros de ms milissegundos com o laço parado (só para teste e foto) */
  desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) this._quadro(ms / 1000); }
  camPose() { return { p: this.camera.position.toArray(), q: this.camera.quaternion.toArray(), fov: this.camera.fov }; }
  /** o mesmo three.js da cena, para o vr.js criar câmeras, painel e etiquetas; pontos de planta [x, z] (metros) viram Vector3 */
  get tres() {
    return { THREE, cena: this.scene, renderer: this.renderer, mundo: this.scene,
      paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] };
  }
  /** espelho do óculos: pose = { p: [x, y, z], q: [x, y, z, w], fov }; null devolve a câmera de antes */
  espelho(pose) {
    const cam = this.camera, ctl = this.controles;
    if (pose && !this.esp) this.espVolta = { pos: cam.position.clone(), alvo: ctl.target.clone(), fov: cam.fov };
    if (!pose) {
      if (this.esp && this.espVolta) { cam.position.copy(this.espVolta.pos); ctl.target.copy(this.espVolta.alvo); cam.fov = this.espVolta.fov; cam.updateProjectionMatrix(); }
      this.esp = null; ctl.enabled = !this.vr; return;
    }
    const novo = !this.esp;
    this.esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
    ctl.enabled = false; this.transicao = null;
    if (novo) { cam.position.copy(this.esp.p); cam.quaternion.copy(this.esp.q); }
  }
  /**
   * "Carona" do óculos: a peça que a pessoa acompanha pela esteira. Fica na mesma peça enquanto ela estiver na correia;
   * quando ela sai (rejeitada ou pega pelo robô), passa para a que vem logo atrás (a mais adiantada que ainda não passou de xRef);
   * se não houver, para a mais nova da correia. Sem peça nenhuma, devolve a entrada da esteira.
   * @param {number|null} xRef  onde a peça acompanhada estava (metros); null = começar pela peça mais nova
   * @returns {{ id: number|null, pos: THREE.Vector3 }}
   */
  carona(xRef) {
    const G = this.G;
    let obj = this.caronaId === null || xRef === null ? null : this.pecas.get(this.caronaId);
    if (!obj || obj.userData.estado !== 'esteira') {
      obj = null; let nova = null;
      for (const o of this.pecas.values()) {
        if (o.userData.estado !== 'esteira') continue;
        if (!nova || o.position.x < nova.position.x) nova = o;
        if (xRef !== null && xRef !== undefined && o.position.x <= xRef + 0.3 && (!obj || o.position.x > obj.position.x)) obj = o;
      }
      obj = obj || nova;
      this.caronaId = obj ? obj.userData.id : null;
    }
    return { id: this.caronaId, pos: obj ? obj.position.clone() : new THREE.Vector3(G.X_S1 + 0.6, G.TOPO + G.ALT / 2, 0) };
  }
  /** liga ou desliga o desenho do campo do Sistema de Visão (o que a câmera enxerga), recurso da realidade virtual */
  campoVisao(ligado) { this.campoLigado = !!ligado; this.campo.visible = this.campoLigado; }

  // ================================================================== API (igual à versão anterior)
  atualizar(est) {
    const io = est.io;
    if (this.correiaAlvo === null) this.correiaVis = est.correia;
    this.correiaAlvo = est.correia;
    this.cilAlvo = est.cilindro;
    this.toolAlvo.set(est.robo.tool.x, est.robo.tool.y, est.robo.tool.z);

    const vistas = new Set();
    for (const p of est.pecas) {
      vistas.add(p.id);
      let obj = this.pecas.get(p.id);
      if (!obj) {
        obj = this._criarPeca(p);
        obj.position.set(p.x, p.y, p.z);
        this.pecas.set(p.id, obj);
        this.scene.add(obj);
      }
      obj.userData.alvo.set(p.x, p.y, p.z);
      obj.userData.ry = p.ry;
      obj.userData.estado = p.estado;
    }
    for (const [id, obj] of this.pecas) if (!vistas.has(id)) { this.scene.remove(obj); this.pecas.delete(id); }

    for (const [nome, s] of Object.entries(this.sensores)) {
      const on = !!io[nome];
      s.led.material.emissiveIntensity = on ? 3.2 : 0.12;
      s.feixe.material.color.setHex(on ? 0xff8a00 : 0xff2a2a);
      s.feixe.material.opacity = on ? 0.8 : 0.22;
      s.rotulo.element.classList.toggle('ativo', on);
    }
    this.motorLigado = !!io.MOTOR_ESTEIRA;
    this.ledMotor.material.emissiveIntensity = io.MOTOR_ESTEIRA ? 3 : 0.08;
    this.rotMotor.element.classList.toggle('ativo', !!io.MOTOR_ESTEIRA);
    this.rotAlim.element.classList.toggle('ativo', !!io.ALIMENTADOR);
    this.ledAlim.material.emissiveIntensity = io.ALIMENTADOR ? 3 : 0.08;
    this.ledValvula.material.emissiveIntensity = io.CILINDRO_REJEITO ? 3 : 0.08;
    this.ledReed.material.emissiveIntensity = io.CIL_AVANCADO ? 3 : 0.08;
    this.rotCil.element.classList.toggle('ativo', !!io.CILINDRO_REJEITO);
    this.anelRobo.material.emissiveIntensity = est.robo.ativo ? 2.6 : 0.15;
    this.rotRobo.element.classList.toggle('ativo', !!io.ROBO_PICK);
    this.torre.verde.material.emissiveIntensity = io.LAMP_VERDE ? 3.4 : 0;
    this.torre.amarela.material.emissiveIntensity = io.LAMP_AMARELA ? 3.4 : 0;
    this.torre.vermelha.material.emissiveIntensity = io.LAMP_VERMELHA ? 3.4 : 0;
    this.ledCamera.material.emissiveIntensity = io.VISAO_TRIGGER ? 3 : 0.2;
    this.rotVisao.element.classList.toggle('ativo', !!io.VISAO_TRIGGER);
    // campo do Sistema de Visão: guarda o último resultado para colorir o campo (verde OK, vermelho NG) por 2 s
    const v = est.visao;
    if (v && v.resultadoSeq !== this.campoSeq) { if (this.campoSeq !== undefined && v.resultadoSeq > 0) { this.campoRes = v.resultado; this.campoAte = performance.now() + 2000; } this.campoSeq = v.resultadoSeq; }
  }

  flash() { this.flashNivel = 1; }
  atualizarTexturaVisao() { if (this.texVisao) this.texVisao.needsUpdate = true; }
  mostrarRotulos(ver) { this.rotulosRenderer.domElement.style.display = ver ? '' : 'none'; }
  definirVista(nome) {
    const v = VISTAS[nome];
    if (!v) return;
    this.transicao = {
      t: 0, dePos: this.camera.position.clone(), deAlvo: this.controles.target.clone(),
      paraPos: new THREE.Vector3(...v.pos), paraAlvo: new THREE.Vector3(...v.alvo),
    };
  }

  _quadro(dtFixo) {
    this.relogio.update();
    const dt = dtFixo !== undefined ? dtFixo : Math.min(this.relogio.getDelta(), 0.1);
    const k = 1 - Math.exp(-dt * 18);   // suaviza entre pacotes do servidor
    const G = this.G;

    if (this.correiaAlvo !== null) {
      const antes = this.correiaVis;
      this.correiaVis += (this.correiaAlvo - this.correiaVis) * k;
      const d = this.correiaVis - antes;
      this.texCorreia.offset.x = -(this.correiaVis / this.tamCorreia) % 1;
      for (const r of this.rolos) r.rotation.z -= d / this.raioTambor;
      this.ventoinha.rotation.z += d * 40;           // motor gira bem mais rápido que o tambor (redução)
      this.eixoSaida.rotation.z -= d / this.raioTambor;
    }
    for (const obj of this.pecas.values()) {
      const alvo = obj.userData.alvo;
      if (obj.position.distanceTo(alvo) > 1.5) obj.position.copy(alvo); else obj.position.lerp(alvo, k);
      obj.rotation.y += (obj.userData.ry - obj.rotation.y) * k;
    }
    this.cilVis += (this.cilAlvo - this.cilVis) * k;
    const face = G.CIL_Z_RECUADO - this.cilVis * G.CIL_CURSO;
    this.placaCil.position.z = face + 0.02;
    this.hasteCil.position.z = face + 0.04 + 0.65;

    this.toolVis.lerp(this.toolAlvo, k);
    this._ik(this.toolVis);

    if (this.flashNivel > 0.001) this.flashNivel *= Math.exp(-dt * 16); else this.flashNivel = 0;
    this.difusor.material.emissiveIntensity = 0.4 + this.flashNivel * 14;
    this.luzFlash.intensity = this.flashNivel * 12;
    if (this.campoLigado) this._atualizaCampo();

    // o prédio fechado (teto, paredes da frente e dos lados) só existe para quem está dentro: o óculos e o espelho do óculos
    this.predio.visible = !!this.vr || !!this.esp; this.calhaParede.visible = !this.predio.visible;
    if (this.vr) { this.vr.quadro(dt, performance.now()); return; }   // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (this.esp) {                                                    // espelho: a câmera do PC persegue a cabeça de quem está de óculos
      const k2 = Math.min(1, 14 * dt), cam = this.camera;
      cam.position.lerp(this.esp.p, k2); cam.quaternion.slerp(this.esp.q, k2);
      if (Math.abs(cam.fov - this.esp.fov) > 0.5) { cam.fov = this.esp.fov; cam.updateProjectionMatrix(); }
      this.renderer.render(this.scene, cam);
      this.rotulosRenderer.render(this.scene, cam);
      return;
    }

    if (this.transicao) {
      const tr = this.transicao;
      tr.t = Math.min(1, tr.t + dt / 0.9);
      const e = tr.t < 0.5 ? 4 * tr.t ** 3 : 1 - (-2 * tr.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(tr.dePos, tr.paraPos, e);
      this.controles.target.lerpVectors(tr.deAlvo, tr.paraAlvo, e);
      if (tr.t >= 1) this.transicao = null;
    }
    this.controles.update();
    this.renderer.render(this.scene, this.camera);
    this.rotulosRenderer.render(this.scene, this.camera);
  }

  _redimensionar() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.rotulosRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _rotulo(texto, x, y, z, pai = this.scene) {
    const div = document.createElement('div');
    div.className = 'rotulo3d';
    div.textContent = texto;
    const obj = new CSS2DObject(div);
    obj.position.set(x, y, z);
    pai.add(obj);
    return obj;
  }

  // ================================================================== galpão: piso epóxi, faixas, parede, pilares
  _galpao() {
    const piso = texRuido('#aeb2ad', 0.09, 512, 26000, (c, t) => {
      c.strokeStyle = 'rgba(0,0,0,0.07)'; c.lineWidth = 2;               // juntas de dilatação a cada 4 m
      c.beginPath(); c.moveTo(0, 1); c.lineTo(t, 1); c.moveTo(1, 0); c.lineTo(1, t); c.stroke();
    });
    piso.repeat.set(20, 20);
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std({ map: piso, roughness: 0.55, metalness: 0.05 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true;
    this.scene.add(chao);

    const faixa = (x1, z1, x2, z2, larg = 0.1, cor = 0xf2c200) => {
      const comp = Math.hypot(x2 - x1, z2 - z1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(comp, larg), std({ color: cor, roughness: 0.5 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      m.position.set((x1 + x2) / 2, 0.003, (z1 + z2) / 2); m.receiveShadow = true;
      this.scene.add(m);
    };
    // corredores de circulação ao longo da linha
    faixa(-11, 2.7, 11, 2.7); faixa(-11, 3.05, 11, 3.05);
    faixa(-11, -3.35, 11, -3.35);
    // célula do robô: área hachurada amarelo/preto
    const zebra = document.createElement('canvas'); zebra.width = 128; zebra.height = 16;
    const zc = zebra.getContext('2d');
    for (let i = -16; i < 144; i += 32) {
      zc.fillStyle = '#f2c200'; zc.beginPath(); zc.moveTo(i, 16); zc.lineTo(i + 16, 0); zc.lineTo(i + 32, 0); zc.lineTo(i + 16, 16); zc.fill();
      zc.fillStyle = '#16181b'; zc.beginPath(); zc.moveTo(i + 16, 16); zc.lineTo(i + 32, 0); zc.lineTo(i + 48, 0); zc.lineTo(i + 32, 16); zc.fill();
    }
    const tz = new THREE.CanvasTexture(zebra); tz.wrapS = THREE.RepeatWrapping; tz.colorSpace = THREE.SRGBColorSpace;
    const hach = (x1, z1, x2, z2) => {
      const comp = Math.hypot(x2 - x1, z2 - z1);
      const t = tz.clone(); t.needsUpdate = true; t.repeat.x = comp / 0.9;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(comp, 0.12), std({ map: t, roughness: 0.6 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      m.position.set((x1 + x2) / 2, 0.004, (z1 + z2) / 2); m.receiveShadow = true;
      this.scene.add(m);
    };
    hach(5.0, -0.75, 8.6, -0.75); hach(8.6, -0.75, 8.6, -2.65); hach(8.6, -2.65, 5.0, -2.65); hach(5.0, -2.65, 5.0, -0.75);

    // parede de fundo com painéis, rodapé e pilares metálicos
    const painelTex = texRuido('#d4d7d3', 0.04, 256, 3000, (c, t) => {
      c.fillStyle = 'rgba(0,0,0,0.10)'; for (let x = 0; x < t; x += 32) c.fillRect(x, 0, 2, t);   // ondas da telha
      c.fillStyle = 'rgba(255,255,255,0.18)'; for (let x = 4; x < t; x += 32) c.fillRect(x, 0, 2, t);
    });
    painelTex.repeat.set(16, 2);
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(60, 9), std({ map: painelTex, roughness: 0.75, metalness: 0.2 }));
    parede.position.set(0, 4.5, -7.2); parede.receiveShadow = true;
    this.scene.add(parede);
    this.scene.add(caixa(60, 1.1, 0.12, std({ color: 0x8c918d, roughness: 0.8 }), 0, 0.55, -7.12));   // mureta de concreto
    for (const x of [-12, -6, 0, 6, 12]) {
      const p = new THREE.Group(); p.position.set(x, 0, -6.95);
      p.add(caixa(0.36, 8.5, 0.05, std({ color: 0xa9b2ba, metalness: 0.4, roughness: 0.55 }), 0, 4.25, 0.18));  // alma
      p.add(caixa(0.05, 8.5, 0.4, std({ color: 0xa9b2ba, metalness: 0.4, roughness: 0.55 }), -0.16, 4.25, 0.18)); // mesas
      p.add(caixa(0.05, 8.5, 0.4, std({ color: 0xa9b2ba, metalness: 0.4, roughness: 0.55 }), 0.16, 4.25, 0.18));
      p.add(caixa(0.6, 0.02, 0.6, M.aco, 0, 0.01, 0.18));
      this.scene.add(p);
    }
    // eletrocalha aérea ao longo da parede
    this.calhaParede = caixa(26, 0.08, 0.3, M.inox, 0, 3.2, -6.7); this.scene.add(this.calhaParede);
  }

  // ================================================================== esteira de correia com perfil de alumínio
  _esteira() {
    const G = this.G;
    const L = G.X_FIM - G.X_INI, cx = (G.X_FIM + G.X_INI) / 2, W = G.MEIA_LARG * 2;
    const rT = 0.08; this.raioTambor = rT;
    const yT = G.TOPO - 0.04 - rT;        // centro dos tambores (a correia de 4 cm apoia no topo do tambor)
    this.yTambor = yT;

    // correia de PVC verde-escura com trama fina (textura que corre)
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    cv.width = 1024; cv.height = 128;                                   // 1 ladrilho = 3 m de correia
    c.fillStyle = '#28332d'; c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 26000; i++) { const v = Math.random() * 0.07; c.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${v * 1.4})`; c.fillRect(Math.random() * 1024, Math.random() * 128, 1.2, 1.2); }
    c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1;
    for (let y = 0; y < 128; y += 3) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }   // trama longitudinal fina
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, 0, 5, 128);            // emenda vulcanizada
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(5, 0, 2, 128);
    this.texCorreia = new THREE.CanvasTexture(cv);
    this.texCorreia.wrapS = this.texCorreia.wrapT = THREE.RepeatWrapping;
    this.tamCorreia = 3;                                                  // metros por ladrilho da textura
    this.texCorreia.repeat.set(L / this.tamCorreia, 1);
    this.texCorreia.colorSpace = THREE.SRGBColorSpace;
    this.texCorreia.anisotropy = 8;
    const matCorreia = std({ map: this.texCorreia, roughness: 0.78, metalness: 0.02 });
    this.scene.add(caixa(L, 0.04, W, matCorreia, cx, G.TOPO - 0.02, 0));                 // ramo de carga
    const retorno = caixa(L, 0.04, W, matCorreia, cx, yT - rT - 0.02, 0);                   // ramo de retorno
    retorno.rotation.z = Math.PI; this.scene.add(retorno);
    for (const [x, lado] of [[G.X_INI, -1], [G.X_FIM, 1]]) {                               // correia dobrando no tambor
      const g = new THREE.CylinderGeometry(rT + 0.04, rT + 0.04, W, 40, 1, true, lado > 0 ? 0 : Math.PI, Math.PI);
      g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, std({ color: 0x232d28, roughness: 0.8, side: THREE.DoubleSide }));
      m.position.set(x, yT, 0); m.castShadow = true; this.scene.add(m);
    }

    // tambores (giram) com tampas e parafusos aparentes
    const cvr = document.createElement('canvas'); cvr.width = 128; cvr.height = 128;
    const cr = cvr.getContext('2d');
    cr.fillStyle = '#b8bec5'; cr.fillRect(0, 0, 128, 128);
    cr.fillStyle = '#6b737c'; cr.beginPath(); cr.arc(64, 64, 22, 0, Math.PI * 2); cr.fill();
    cr.fillStyle = '#d6dbe0'; cr.beginPath(); cr.arc(64, 64, 10, 0, Math.PI * 2); cr.fill();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; cr.fillStyle = '#4a5058'; cr.beginPath(); cr.arc(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42, 7, 0, Math.PI * 2); cr.fill(); }
    cr.fillStyle = '#e1a100'; cr.fillRect(60, 2, 8, 20);   // marca de giro
    const texTampa = new THREE.CanvasTexture(cvr); texTampa.colorSpace = THREE.SRGBColorSpace;
    this.rolos = [G.X_INI, G.X_FIM].map((x) => {
      const r = cilindro(rT, W + 0.03, M.aco, 'z', 40);
      r.position.set(x, yT, 0);
      for (const s of [-1, 1]) {
        const tampa = new THREE.Mesh(new THREE.CircleGeometry(rT, 40), std({ map: texTampa, metalness: 0.7, roughness: 0.35 }));
        tampa.position.z = s * (W / 2 + 0.016); if (s < 0) tampa.rotation.y = Math.PI;
        r.add(tampa);
      }
      this.scene.add(r);
      return r;
    });

    // longarinas laterais: perfil 60 × 180 mm com canais em T, cabeceiras e mancais
    const yLong = G.TOPO - 0.11, alt = 0.18;
    for (const s of [-1, 1]) {
      const z = s * (G.MEIA_LARG + 0.05);
      this.scene.add(perfilX(0.06, alt, L + 0.36, M.aluminio, cx, yLong, z, 3));
      for (const x of [G.X_INI, G.X_FIM]) {
        // mancal de flange (UCF) por fora da longarina
        const m = new THREE.Group(); m.position.set(x, yT, z + s * 0.045);
        m.add(rcaixa(0.13, 0.13, 0.03, 0.02, M.grafite));
        m.add(cilindro(0.035, 0.05, M.aco, 'z', 24).translateZ(s * 0.02));
        for (const [dx, dy] of [[-0.045, -0.045], [0.045, -0.045], [-0.045, 0.045], [0.045, 0.045]]) m.add(cilindro(0.008, 0.04, M.cromo, 'z', 6).translateX(dx).translateY(dy));
        m.add(cilindro(0.022, 0.06, M.aco, 'z', 16).translateZ(s * 0.05));                    // ponta do eixo
        this.scene.add(m);
      }
      // esticador da correia na cauda (lado da saída)
      this.scene.add(caixa(0.22, 0.04, 0.02, M.inox, G.X_FIM - 0.12, yT + 0.1, z + s * 0.035));
      this.scene.add(cilindro(0.008, 0.25, M.cromo, 'x', 8).translateX(G.X_FIM - 0.14).translateY(yT + 0.1).translateZ(z + s * 0.05));
    }
    // cabeceiras (chapas de fechamento) — já ficam escondidas atrás da dobra da correia

    // pernas: perfis 60 × 60, pés niveladores, travessas e mãos-francesas
    const yBaixo = yLong - alt / 2;
    for (const x of [-5.4, -1.8, 1.8, 5.4]) {
      for (const s of [-1, 1]) {
        const z = s * (G.MEIA_LARG + 0.05);
        this.scene.add(coluna(0.06, yBaixo - 0.1, M.aluminio, x, 0.1, z));
        this.scene.add(peNivelador(x, z, 0.04));
        // mão-francesa ao longo da esteira
        const lado = x < 0 ? 1 : -1;
        const dg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 0.04), M.aluminioEsc);
        dg.position.set(x + lado * 0.18, yBaixo - 0.22, z); dg.rotation.z = -lado * 0.72; dg.castShadow = true;
        this.scene.add(dg);
      }
      for (const yt of [0.32, yBaixo - 0.06]) {                 // travessas entre as pernas (ao longo de Z)
        const tv = new THREE.Mesh(geoPerfil(0.05, 0.05, W + 0.1, 1), M.aluminio);
        tv.rotation.y = Math.PI / 2; tv.position.set(x, yt, 0); tv.castShadow = true; tv.receiveShadow = true;
        this.scene.add(tv);
      }
    }
    for (const s of [-1, 1]) this.scene.add(perfilX(0.05, 0.05, 10.8, M.aluminioEsc, 0, 0.32, s * (G.MEIA_LARG + 0.05), 1));

    // plaqueta de identificação na longarina
    const plq = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), std({ map: texTexto(['TC-01', 'TRANSPORTADOR DE CORREIA'], { w: 512, h: 128 }), roughness: 0.5 }));
    plq.position.set(-3.6, yLong, G.MEIA_LARG + 0.081); this.scene.add(plq);
  }

  // ================================================================== motorredutor WEG (motor W22 + redutor no eixo do tambor)
  _motorredutor() {
    const G = this.G;
    const zEixo = G.MEIA_LARG + 0.05 + 0.13;      // fora da longarina, no eixo do tambor de acionamento (entrada)
    const base = new THREE.Group(); base.position.set(G.X_INI, this.yTambor, zEixo);
    this.scene.add(base);

    // redutor de eixos ortogonais (carcaça fundida com nervuras), eixo de saída oco no eixo do tambor
    const red = new THREE.Group(); base.add(red);
    red.add(rcaixa(0.3, 0.3, 0.2, 0.04, M.azulWeg, 0, -0.02, 0.02));
    for (const dy of [-0.09, 0, 0.09]) red.add(caixa(0.31, 0.012, 0.18, M.azulWeg, 0, dy - 0.02, 0.02));   // nervuras
    this.eixoSaida = cilindro(0.06, 0.04, M.aco, 'z', 24); this.eixoSaida.position.z = -0.1;
    const marca = caixa(0.02, 0.04, 0.005, M.amarelo, 0, 0.045, 0.021, false); this.eixoSaida.add(marca);  // marca de giro no anel
    red.add(this.eixoSaida);
    red.add(cilindro(0.075, 0.05, M.azulWeg, 'z', 32).translateZ(0.14));                                  // tampa do lado oposto
    // braço de torção preso na longarina
    red.add(caixa(0.04, 0.32, 0.03, M.aco, 0.1, -0.28, -0.05));
    red.add(cilindro(0.018, 0.06, M.borracha, 'z', 12).translateX(0.1).translateY(-0.43).translateZ(-0.05));
    // flange do motor (motor com eixo ao longo de -X, saindo pela ponta da esteira)
    red.add(cilindro(0.09, 0.04, M.azulWeg, 'x', 32).translateX(-0.17).translateY(-0.02).translateZ(0.02));

    // motor W22: carcaça aletada, tampa defletora com grade e ventoinha
    const mot = new THREE.Group(); mot.position.set(-0.19, -0.02, 0.02); red.add(mot);
    const Lm = 0.42, rm = 0.1;
    const carc = cilindro(rm, Lm, M.azulWeg, 'x', 40); carc.position.x = -Lm / 2; mot.add(carc);
    for (let i = 0; i < 20; i++) {                         // aletas axiais
      const a = (i / 20) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) > 0.85) continue;          // abre espaço para a caixa de ligação (em cima) e os pés (embaixo)
      const al = caixa(Lm - 0.03, 0.035, 0.008, M.azulWeg, -Lm / 2, Math.sin(a) * (rm + 0.012), Math.cos(a) * (rm + 0.012), true);
      al.rotation.x = Math.PI / 2 - a; mot.add(al);       // aleta radial
    }
    mot.add(cilindro(rm + 0.01, 0.03, M.azulWeg, 'x', 40).translateX(-0.015));                 // tampa dianteira
    mot.add(cilindro(rm + 0.01, 0.03, M.azulWeg, 'x', 40).translateX(-Lm + 0.015));            // tampa traseira
    // tampa defletora com grade
    const cvg = document.createElement('canvas'); cvg.width = cvg.height = 128;
    const cg = cvg.getContext('2d');
    cg.fillStyle = '#1f5fb4'; cg.fillRect(0, 0, 128, 128);
    cg.globalCompositeOperation = 'destination-out';       // furos de verdade: a ventoinha aparece por trás da grade
    for (let r = 14; r < 60; r += 9) for (let k = 0; k < Math.floor(r * 0.55); k++) { const a = k / Math.floor(r * 0.55) * Math.PI * 2; cg.beginPath(); cg.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 3, 0, Math.PI * 2); cg.fill(); }
    const texGrade = new THREE.CanvasTexture(cvg); texGrade.colorSpace = THREE.SRGBColorSpace;
    const defl = new THREE.Mesh(new THREE.CylinderGeometry(rm + 0.018, rm + 0.018, 0.12, 40, 1, true).rotateZ(Math.PI / 2), std({ color: 0x1f5fb4, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide }));
    defl.position.x = -Lm - 0.06; defl.castShadow = true; mot.add(defl);              // tampa defletora (casca aberta)
    const grade = new THREE.Mesh(new THREE.CircleGeometry(rm + 0.016, 40), std({ map: texGrade, roughness: 0.5, metalness: 0.3, alphaTest: 0.5, side: THREE.DoubleSide }));
    grade.rotation.y = -Math.PI / 2; grade.position.x = -Lm - 0.121; mot.add(grade);
    // ventoinha (gira) logo atrás da grade
    const vGrupo = new THREE.Group(); vGrupo.position.x = -Lm - 0.1; vGrupo.rotation.y = -Math.PI / 2; mot.add(vGrupo);
    this.ventoinha = new THREE.Group(); vGrupo.add(this.ventoinha);
    for (let i = 0; i < 6; i++) { const p = caixa(0.17, 0.035, 0.006, M.preto, 0, 0, 0, false); p.rotation.z = i * Math.PI / 3; this.ventoinha.add(p); }
    // pés e caixa de ligação com prensa-cabo
    for (const dx of [-0.08, -Lm + 0.08]) mot.add(caixa(0.06, 0.05, 0.22, M.azulWeg, dx, -rm - 0.02, 0));
    const cxl = new THREE.Group(); cxl.position.set(-Lm / 2 + 0.03, rm + 0.035, 0); mot.add(cxl);
    cxl.add(rcaixa(0.12, 0.07, 0.12, 0.012, M.azulWeg));
    cxl.add(cilindro(0.016, 0.04, M.preto, 'z', 12).translateZ(0.075));
    this.ledMotor = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), lampadaMat(0x22c55e, false));
    this.ledMotor.position.set(0.04, 0.038, 0.04); cxl.add(this.ledMotor);
    // placa de identificação
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.06), std({ map: texTexto(['WEG', 'W22 · 0,75 kW · IV pólos'], { w: 256, h: 150, fundo: '#cfd4d8', fonte: 'bold 60px Arial' }), metalness: 0.6, roughness: 0.4 }));
    placa.position.set(-Lm / 2 - 0.06, 0.02, rm + 0.013); mot.add(placa);

    this.rotMotor = this._rotulo('Motorredutor M1', G.X_INI - 0.45, this.yTambor + 0.42, zEixo + 0.1);
  }

  // ================================================================== alimentador: magazine com guias, pilha de peças e escape pneumático
  _alimentador() {
    const G = this.G, X = G.X_S1;
    const rg = G.R + 0.05, yBase = G.TOPO + 0.32, yTopo = G.ALIM_Y + 0.9;
    const g = new THREE.Group(); g.position.set(X, 0, 0); this.scene.add(g);
    for (let i = 0; i < 4; i++) {                                     // 4 hastes-guia em inox
      const a = Math.PI / 4 + i * Math.PI / 2;
      g.add(cilindro(0.012, yTopo - yBase, M.inox, 'y', 12).translateX(Math.cos(a) * rg).translateY((yTopo + yBase) / 2).translateZ(Math.sin(a) * rg));
    }
    for (const y of [yBase, G.ALIM_Y + 0.25, yTopo]) {                // anéis de fixação
      const anel = new THREE.Mesh(new THREE.TorusGeometry(rg, 0.016, 10, 48), M.aluminio);
      anel.rotation.x = Math.PI / 2; anel.position.y = y; anel.castShadow = true; g.add(anel);
    }
    // peças empilhadas no magazine (o servidor solta a de baixo, a partir de ALIM_Y)
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(this._geoPeca(-1), M.peca);
      p.position.y = G.ALIM_Y + 0.16 + i * (G.ALT + 0.004); p.rotation.y = i * 0.7; p.castShadow = true;
      g.add(p);
    }
    // escape: dois cilindros pneumáticos compactos com lâminas
    for (const s of [-1, 1]) {
      const c = new THREE.Group(); c.position.set(0, G.ALIM_Y + 0.02, s * (rg + 0.12)); g.add(c);
      c.add(rcaixa(0.09, 0.07, 0.14, 0.01, M.aluminio));
      c.add(caixa(0.06, 0.012, 0.1, M.aco, 0, 0, -s * 0.11));
      c.add(cilindro(0.008, 0.02, M.cromo, 'x', 8).translateZ(s * 0.06).translateY(0.02));
    }
    // válvula do escape com LED (acende quando o CLP liga o ALIMENTADOR)
    const v = new THREE.Group(); v.position.set(0.18, G.ALIM_Y + 0.02, -rg - 0.2); g.add(v);
    v.add(rcaixa(0.05, 0.08, 0.12, 0.008, M.grafite));
    v.add(cilindro(0.022, 0.05, M.preto, 'y', 16).translateY(0.06));
    this.ledAlim = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), lampadaMat(0xfacc15, false));
    this.ledAlim.position.set(0, 0.09, 0); v.add(this.ledAlim);
    // coluna de sustentação com braços
    const zc = -1.05;
    g.add(coluna(0.08, yTopo + 0.12, M.aluminio, 0, 0, zc));
    g.add(caixa(0.3, 0.015, 0.3, M.aco, 0, 0.008, zc));
    for (const y of [yBase, yTopo]) {
      const braco = new THREE.Mesh(geoPerfil(0.06, 0.06, -zc - rg + 0.03, 1), M.aluminio);
      braco.rotation.y = Math.PI / 2; braco.position.set(0, y, (zc - rg) / 2); braco.castShadow = true; g.add(braco);
    }
    this.rotAlim = this._rotulo('Alimentador', X, yTopo + 0.25, 0);
  }

  // ================================================================== fotocélula reflexiva no perfil, refletor do outro lado
  _sensor(x, texto) {
    const G = this.G;
    const g = new THREE.Group(); g.position.x = x; this.scene.add(g);
    const y = G.TOPO + 0.07, zl = G.MEIA_LARG + 0.08;         // face externa da longarina
    // cantoneira de fixação (do canal da longarina até a altura do feixe)
    g.add(caixa(0.05, y - (G.TOPO - 0.08) + 0.04, 0.006, M.inox, 0, (y + G.TOPO - 0.08) / 2, zl + 0.003));
    g.add(caixa(0.05, 0.006, 0.06, M.inox, 0, y - 0.045, zl - 0.025));
    // corpo do sensor (tipo W12): lente voltada para a esteira
    const corpo = rcaixa(0.045, 0.075, 0.06, 0.006, M.grafite, 0, y, zl - 0.03);
    g.add(corpo);
    g.add(caixa(0.046, 0.012, 0.061, M.amarelo, 0, y + 0.032, zl - 0.03, false));          // tampa superior
    const lente = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.032), std({ color: 0x0b1724, metalness: 0.9, roughness: 0.08 }));
    lente.rotation.y = Math.PI; lente.position.set(0, y, zl - 0.0605); g.add(lente);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.01), lampadaMat(0xffa500, false));
    led.position.set(-0.01, y + 0.04, zl - 0.03); g.add(led);
    const ledPot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.01), std({ color: 0x0a3a14, emissive: 0x22c55e, emissiveIntensity: 1.4 }));
    ledPot.position.set(0.01, y + 0.04, zl - 0.03); g.add(ledPot);
    g.add(cilindro(0.007, 0.03, M.cromo, 'y', 10).translateY(y - 0.05).translateZ(zl - 0.03));       // conector M12
    g.add(tubo([[0, y - 0.065, zl - 0.03], [0, y - 0.12, zl - 0.02], [0, G.TOPO - 0.11, zl + 0.012]], 0.005, M.tuboPreto, 12));
    // refletor no lado oposto
    const zr = -zl;
    g.add(caixa(0.05, y - (G.TOPO - 0.08) + 0.04, 0.006, M.inox, 0, (y + G.TOPO - 0.08) / 2, zr - 0.003));
    const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 6).rotateX(Math.PI / 2), std({ color: 0xc0181d, roughness: 0.25, metalness: 0.2 }));
    refl.position.set(0, y, zr + 0.01); g.add(refl);
    // feixe visível (vermelho; laranja quando detecta)
    const comp = (zl - 0.061) - (zr + 0.016);
    const feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, comp, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.22, depthWrite: false }));
    feixe.position.set(0, y, ((zl - 0.061) + (zr + 0.016)) / 2); g.add(feixe);
    return { led, feixe, rotulo: this._rotulo(texto, 0, y + 0.2, zl, g) };
  }

  // ================================================================== estação de visão: pórtico, câmera e iluminação em anel
  _estacaoVisao() {
    const G = this.G;
    // coluna em balanço ATRÁS da esteira (a frente fica livre para ver a inspeção), braço até o centro e até a câmera
    const X = G.X_VISAO, xp = X + 0.68, hP = 2.55, zp = G.MEIA_LARG + 0.35;
    this.xPortico = xp; this.hPortico = hP; this.zPortico = zp;
    this.scene.add(coluna(0.1, hP + 0.05, M.aluminio, xp, 0, -zp));
    this.scene.add(caixa(0.3, 0.018, 0.3, M.aco, xp, 0.009, -zp));
    for (const [dx, dz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) this.scene.add(cilindro(0.009, 0.03, M.cromo, 'y', 6).translateX(xp + dx).translateY(0.02).translateZ(-zp + dz));
    const trav = new THREE.Mesh(geoPerfil(0.08, 0.08, zp + 0.1, 2), M.aluminio);
    trav.rotation.y = Math.PI / 2; trav.position.set(xp, hP, -zp / 2 + 0.05); trav.castShadow = true; this.scene.add(trav);
    this.scene.add(rcaixa(0.13, 0.13, 0.13, 0.01, M.aluminioEsc, xp, hP, -zp));                            // união coluna-viga
    const mf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), M.aluminioEsc);                    // mão-francesa
    mf.position.set(xp, hP - 0.2, -zp + 0.2); mf.rotation.x = 0.8; mf.castShadow = true; this.scene.add(mf);
    this.scene.add(perfilX(0.06, 0.06, xp - X + 0.08, M.aluminio, (xp + X) / 2, hP - 0.07, 0, 1));    // braço até a câmera

    // câmera de inspeção (corpo, lente com anel de foco, conector e LED de estado)
    const cam = new THREE.Group(); cam.position.set(X, hP - 0.1, 0); this.scene.add(cam);
    cam.add(caixa(0.1, 0.012, 0.1, M.aco, 0, -0.005, 0));                                          // placa de fixação
    cam.add(rcaixa(0.075, 0.11, 0.075, 0.01, M.preto, 0, -0.07, 0));
    cam.add(caixa(0.076, 0.012, 0.076, std({ color: 0xc81e24, roughness: 0.45 }), 0, -0.03, 0, false));
    cam.add(cilindro(0.03, 0.05, M.grafite, 'y', 28).translateY(-0.15));
    cam.add(cilindro(0.032, 0.012, M.aluminio, 'y', 28).translateY(-0.135));
    cam.add(cilindro(0.026, 0.004, std({ color: 0x0a1a2a, metalness: 1, roughness: 0.04 }), 'y', 28).translateY(-0.177));
    cam.add(cilindro(0.008, 0.03, M.cromo, 'z', 10).translateY(-0.06).translateZ(-0.05));
    this.ledCamera = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), lampadaMat(0x22c55e, false));
    this.ledCamera.position.set(0.02, -0.04, 0.039); cam.add(this.ledCamera);

    // iluminação em anel: carcaça quadrada com difusor circular (pisca no disparo)
    const yAnel = G.TOPO + 0.62;
    const q = new THREE.Shape();
    q.moveTo(-0.24, -0.24); q.lineTo(0.24, -0.24); q.lineTo(0.24, 0.24); q.lineTo(-0.24, 0.24); q.closePath();
    const furo = new THREE.Path(); furo.absarc(0, 0, 0.09, 0, Math.PI * 2, true); q.holes.push(furo);
    const geo = new THREE.ExtrudeGeometry(q, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 32 });
    geo.rotateX(-Math.PI / 2);
    const carc = new THREE.Mesh(geo, M.grafite); carc.position.set(X, yAnel, 0); carc.castShadow = true; this.scene.add(carc);
    this.difusor = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.2, 48).rotateX(Math.PI / 2),
      std({ color: 0xeef2f6, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.4, side: THREE.DoubleSide }));
    this.difusor.position.set(X, yAnel - 0.012, 0); this.scene.add(this.difusor);
    for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
      const h = hP - 0.1 - (yAnel + 0.06);
      this.scene.add(cilindro(0.008, h, M.inox, 'y', 8).translateX(X + dx).translateY(yAnel + 0.06 + h / 2).translateZ(dz));
    }
    this.scene.add(tubo([[X + 0.2, yAnel + 0.06, 0.2], [X + 0.25, yAnel + 0.35, 0.18], [X + 0.12, hP - 0.12, 0.05]], 0.006, M.tuboPreto, 16));
    this.luzFlash = new THREE.SpotLight(0xffffff, 0, 3, 0.75, 0.5, 2);
    this.luzFlash.position.set(X, yAnel - 0.03, 0);
    this.luzFlash.target.position.set(X, 0, 0);
    this.scene.add(this.luzFlash, this.luzFlash.target);
    this.rotVisao = this._rotulo('Sistema de Visão', X - 0.42, hP - 0.18, 0.05);
  }

  // ================================================================== painel elétrico: monitor da inspeção na porta, controlador pelo visor, sinaleiro
  _painelEletrico(canvasVisao) {
    const px = 2.6, pz = -2.45, L = 0.8, H = 1.8, P = 0.4, yb = 0.1;
    this.painelPos = { x: px, z: pz };
    const g = new THREE.Group(); g.position.set(px, 0, pz); this.scene.add(g);
    g.add(caixa(L, yb, P, M.preto, 0, yb / 2, 0));                                         // rodapé
    g.add(caixa(L, H, P, M.painel, 0, yb + H / 2, 0));                                     // corpo
    g.add(caixa(L + 0.04, 0.03, P + 0.04, M.painel, 0, yb + H + 0.015, 0));                // teto
    const zf = P / 2;
    const porta = caixa(L - 0.02, H - 0.02, 0.02, M.painel, 0, yb + H / 2, zf + 0.011); g.add(porta);
    for (const y of [0.35, 1.55]) g.add(cilindro(0.012, 0.06, M.aco, 'y', 12).translateX(-L / 2 + 0.01).translateY(y).translateZ(zf + 0.02));   // dobradiças
    g.add(rcaixa(0.03, 0.16, 0.03, 0.01, M.preto, L / 2 - 0.07, 1.1, zf + 0.035));       // manopla
    // grelha de ventilação embaixo
    for (let i = 0; i < 6; i++) g.add(caixa(0.22, 0.008, 0.01, M.grafite, -0.18, 0.2 + i * 0.022, zf + 0.023, false));
    // visor (vidro) com o interior: placa de montagem, controlador de visão e bornes
    const yv = 0.72, hv = 0.42, lv = 0.52;
    g.add(caixa(lv + 0.04, hv + 0.04, 0.012, M.preto, 0, yv, zf + 0.022, false));
    const vidro = new THREE.Mesh(new THREE.PlaneGeometry(lv, hv), M.vidro); vidro.position.set(0, yv, zf + 0.03); g.add(vidro);
    const interior = caixa(lv, hv, 0.005, std({ color: 0xd9a441, metalness: 0.3, roughness: 0.6 }), 0, yv, zf + 0.022 - 0.004, false);   // placa de montagem
    g.add(interior);
    const ctrl = new THREE.Group(); ctrl.position.set(-0.08, yv + 0.02, zf + 0.02); g.add(ctrl);   // controlador (corpo preto, faixa vermelha)
    ctrl.add(caixa(0.16, 0.24, 0.006, M.preto, 0, 0, 0.003, false));
    ctrl.add(caixa(0.16, 0.02, 0.007, std({ color: 0xc81e24 }), 0, 0.11, 0.004, false));
    for (let i = 0; i < 4; i++) ctrl.add(caixa(0.03, 0.02, 0.008, M.grafite, -0.045 + (i % 2) * 0.09, -0.04 - Math.floor(i / 2) * 0.05, 0.005, false));
    for (let i = 0; i < 10; i++) g.add(caixa(0.012, 0.05, 0.008, i % 4 === 3 ? std({ color: 0x2563eb }) : M.cinzaRobo, 0.08 + i * 0.015, yv - 0.13, zf + 0.022, false));   // bornes no trilho
    g.add(caixa(0.18, 0.012, 0.006, M.aco, 0.15, yv - 0.13, zf + 0.019, false));
    // monitor da inspeção na porta, na altura do olho (~1,5 m)
    const ym = 1.48;
    g.add(rcaixa(0.48, 0.36, 0.04, 0.012, M.preto, 0, ym, zf + 0.04));
    this.texVisao = new THREE.CanvasTexture(canvasVisao);
    this.texVisao.colorSpace = THREE.SRGBColorSpace;
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.289), new THREE.MeshBasicMaterial({ map: this.texVisao, toneMapped: false }));
    tela.position.set(0, ym + 0.01, zf + 0.0605); g.add(tela);
    // plaqueta
    const plq = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), std({ map: texTexto(['PN-01', 'PAINEL DA INSPEÇÃO'], { w: 512, h: 128 }), roughness: 0.5 }));
    plq.position.set(0, 1.79, zf + 0.022); g.add(plq);
    // prensa-cabos no teto
    for (const dx of [-0.25, -0.15]) g.add(cilindro(0.018, 0.04, M.preto, 'y', 12).translateX(dx).translateY(yb + H + 0.05));
    this._rotulo('Controlador do Sistema de Visão', px - 0.1, 1.95, pz + 0.3);

    // sinaleiro (coluna luminosa) no teto do painel
    const torre = new THREE.Group(); torre.position.set(px + 0.27, yb + H + 0.03, pz + 0.05); this.scene.add(torre);
    torre.add(cilindro(0.045, 0.03, M.grafite, 'y', 28).translateY(0.015));
    torre.add(cilindro(0.016, 0.16, M.aluminio, 'y', 16).translateY(0.11));
    const seg = (cor, i) => {
      const y0 = 0.2 + i * 0.1;
      torre.add(cilindro(0.052, 0.008, M.cromo, 'y', 32).translateY(y0));
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 32), lampadaMat(cor));
      m.position.y = y0 + 0.05; torre.add(m);
      return m;
    };
    this.torre = { verde: seg(0x22c55e, 0), amarela: seg(0xfacc15, 1), vermelha: seg(0xef4444, 2) };
    torre.add(cilindro(0.052, 0.008, M.cromo, 'y', 32).translateY(0.5));
    torre.add(cilindro(0.05, 0.03, M.grafite, 'y', 32).translateY(0.52));
    this._rotulo('Sinaleiro', px + 0.27, yb + H + 0.75, pz + 0.05);
  }

  // ================================================================== cilindro pneumático ISO 15552 com válvula solenoide
  _cilindro() {
    const G = this.G;
    const y = G.TOPO + 0.085;
    const g = new THREE.Group(); g.position.x = G.X_CIL; this.scene.add(g);
    const zIni = G.CIL_Z_RECUADO + 0.1, comp = 1.25, lado = 0.11;
    const camisa = new THREE.Mesh(geoPerfil(lado, lado, comp - 0.1, 2), M.aluminio);   // camisa em perfil com canais
    camisa.rotation.y = -Math.PI / 2; camisa.position.set(0, y, zIni + comp / 2); camisa.castShadow = true; g.add(camisa);
    for (const zc of [zIni + 0.03, zIni + comp - 0.03]) {                               // tampas com parafusos
      g.add(rcaixa(0.13, 0.13, 0.06, 0.012, M.grafite, 0, y, zc));
      for (const [dx, dy] of [[-0.045, -0.045], [0.045, -0.045], [-0.045, 0.045], [0.045, 0.045]]) g.add(cilindro(0.007, 0.065, M.cromo, 'z', 6).translateX(dx).translateY(y + dy).translateZ(zc));
    }
    g.add(cilindro(0.03, 0.03, M.aco, 'z', 24).translateY(y).translateZ(zIni - 0.015));        // bucha da haste
    this.hasteCil = cilindro(0.022, 1.3, M.cromo, 'z', 24);
    this.hasteCil.position.set(0, y, 0); g.add(this.hasteCil);
    this.placaCil = new THREE.Mesh(new RoundedBoxGeometry(G.CIL_MEIA_LARG * 2, 0.13, 0.04, 2, 0.01), std({ color: 0x2f6fd6, metalness: 0.4, roughness: 0.4 }));
    this.placaCil.position.set(0, y, G.CIL_Z_RECUADO); this.placaCil.castShadow = true; g.add(this.placaCil);
    // sensor magnético (reed) no canal da camisa, com LED
    g.add(caixa(0.012, 0.012, 0.05, M.preto, 0.056, y + 0.03, zIni + 0.2, false));
    this.ledReed = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.012), lampadaMat(0xffa500, false));
    this.ledReed.position.set(0.064, y + 0.03, zIni + 0.2); g.add(this.ledReed);
    // suportes com pés
    for (const zc of [zIni + 0.05, zIni + comp - 0.05]) {
      g.add(coluna(0.06, y - 0.065 - 0.06, M.aluminio, 0, 0.06, zc));
      g.add(peNivelador(0, zc, 0.02));
      g.add(caixa(0.14, 0.012, 0.08, M.aco, 0, y - 0.07, zc));
    }
    // válvula 5/2 com bobina, conector e LED
    const v = new THREE.Group(); v.position.set(0.17, y - 0.02, zIni + comp - 0.2); g.add(v);
    v.add(caixa(0.06, 0.04, 0.16, M.aluminio));
    v.add(rcaixa(0.05, 0.08, 0.05, 0.006, M.preto, 0, 0.06, -0.04));
    v.add(caixa(0.03, 0.02, 0.03, M.grafite, 0, 0.11, -0.04));
    this.ledValvula = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), lampadaMat(0xfacc15, false));
    this.ledValvula.position.set(0, 0.125, -0.04); v.add(this.ledValvula);
    for (const dz of [0.02, 0.05]) v.add(cilindro(0.008, 0.02, M.cromo, 'y', 8).translateY(0.03).translateZ(dz));
    // mangueiras de poliuretano azul até as tomadas do cilindro
    g.add(tubo([[0.17, y + 0.02, zIni + comp - 0.18], [0.12, y + 0.12, zIni + comp - 0.1], [0.03, y + 0.07, zIni + comp - 0.03]], 0.006, M.tuboAzul, 16));
    g.add(tubo([[0.17, y + 0.02, zIni + comp - 0.15], [0.14, y + 0.14, zIni + comp * 0.5], [0.03, y + 0.07, zIni + 0.03]], 0.006, M.tuboAzul, 24));
    g.add(tubo([[0.17, y - 0.04, zIni + comp - 0.27], [0.2, y - 0.5, zIni + comp - 0.3], [0.2, 0.03, zIni + comp - 0.2]], 0.005, M.tuboPreto, 16));   // ar comprimido
    this.rotCil = this._rotulo('Cilindro de rejeito', G.X_CIL, y + 0.32, zIni + 0.6);
  }

  // ================================================================== caixas plásticas industriais (com nervuras e alças) e calha de inox
  _caixaPlastica(x, z, L, P, H, mat) {
    const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g);
    const e = 0.025;
    g.add(caixa(L - 0.02, 0.05, P - 0.02, mat, 0, 0.025, 0));
    for (const s of [-1, 1]) {
      g.add(caixa(L, H, e, mat, 0, H / 2, s * (P / 2 - e / 2)));
      g.add(caixa(e, H, P, mat, s * (L / 2 - e / 2), H / 2, 0));
      g.add(caixa(L + 0.03, 0.035, 0.02, mat, 0, H - 0.017, s * (P / 2 + 0.008)));            // borda reforçada
      g.add(caixa(0.02, 0.035, P + 0.03, mat, s * (L / 2 + 0.008), H - 0.017, 0));
      for (let i = 1; i < 5; i++) g.add(caixa(0.018, H - 0.08, 0.015, mat, -L / 2 + i * L / 5, H / 2 - 0.02, s * (P / 2 + 0.007)));   // nervuras
      g.add(caixa(0.012, 0.05, 0.16, M.preto, s * (L / 2 + 0.002), H - 0.08, 0, false));    // furo da alça
    }
    return g;
  }

  _refugo() {
    const G = this.G;
    const { x, z } = G.LIXEIRA;
    const P = 1.0, H = 0.5;
    this._caixaPlastica(x, z, 1.2, P, H, M.plasticoVermelho);
    // calha em inox com abas laterais
    const z1 = -G.MEIA_LARG - 0.07, y1 = G.TOPO - 0.03, z2 = z + P / 2 + 0.02, y2 = H + 0.03;
    const comp = Math.hypot(z1 - z2, y1 - y2);
    const calha = new THREE.Group(); calha.position.set(x, (y1 + y2) / 2, (z1 + z2) / 2);
    calha.rotation.x = -Math.atan2(y1 - y2, z1 - z2);
    calha.add(caixa(0.9, 0.012, comp, M.inox));
    for (const s of [-1, 1]) calha.add(caixa(0.012, 0.09, comp, M.inox, s * 0.45, 0.045, 0));
    this.scene.add(calha);
    for (const s of [-1, 1]) this.scene.add(coluna(0.04, y2 - 0.02, M.aluminioEsc, x + s * 0.4, 0, z2 + 0.06));
    this._rotulo('Refugo (NG)', x, H + 0.3, z - 0.1);
  }

  _caixaOk() {
    const { x, z } = this.G.CAIXA;
    this._caixaPlastica(x, z, 1.0, 0.9, 0.42, M.plasticoVerde);
    this._rotulo('Aprovadas (OK)', x, 0.7, z);
  }

  // ================================================================== robô industrial de 6 eixos (mesma cinemática da versão anterior)
  _robo() {
    const G = this.G, R = G.ROBO;
    const base = new THREE.Group();
    base.position.set(G.ROBO_BASE.x, 0, G.ROBO_BASE.z);
    this.scene.add(base);
    // placa chumbada no piso e pedestal de aço
    base.add(caixa(0.8, 0.025, 0.8, M.aco, 0, 0.0125, 0));
    for (const [dx, dz] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) base.add(cilindro(0.016, 0.04, M.cromo, 'y', 6).translateX(dx).translateY(0.03).translateZ(dz));
    base.add(caixa(0.4, 0.4, 0.4, M.cinzaRobo, 0, 0.225, 0));
    for (const s of [-1, 1]) base.add(caixa(0.012, 0.3, 0.3, M.grafite, s * 0.206, 0.225, 0, false));   // tampas de inspeção
    base.add(caixa(0.56, 0.025, 0.56, M.aco, 0, 0.4375, 0));
    base.add(torno([[0, 0.45], [0.3, 0.45], [0.3, 0.47], [0.27, 0.5], [0, 0.5]], M.cinzaRobo, 48));   // pé do robô (fixo)
    this.anelRobo = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.012, 8, 48), lampadaMat(0x22c55e, false));
    this.anelRobo.rotation.x = Math.PI / 2; this.anelRobo.position.y = 0.462; base.add(this.anelRobo);
    base.add(cilindro(0.03, 0.08, M.preto, 'x', 16).translateX(-0.25).translateY(0.48));                // conector do cabo de força
    base.add(tubo([[-0.29, 0.48, 0], [-0.5, 0.3, 0.05], [-0.62, 0.025, 0.25], [-1.2, 0.025, 0.4]], 0.022, M.tuboPreto, 24));

    // eixo 1: carrossel
    this.giro = new THREE.Group(); this.giro.position.y = 0.5; base.add(this.giro);
    this.giro.add(torno([[0, 0], [0.27, 0], [0.26, 0.06], [0.22, 0.14], [0, 0.14]], M.laranja, 48));
    this.giro.add(rcaixa(0.36, 0.34, 0.42, 0.06, M.laranja, 0, R.H - 0.5 - 0.05, 0));                  // ombro (até o eixo 2)
    this.giro.add(cilindro(0.065, 0.16, M.preto, 'y', 24).translateX(-0.2).translateY(0.18));            // motor do eixo 1
    this.giro.add(cilindro(0.068, 0.02, M.grafite, 'y', 24).translateX(-0.2).translateY(0.27));

    // eixo 2: ombro
    this.ombro = new THREE.Group(); this.ombro.position.y = R.H - 0.5; this.giro.add(this.ombro);
    this.ombro.add(cilindro(0.17, 0.44, M.laranja, 'z', 40));
    for (const s of [-1, 1]) this.ombro.add(cilindro(0.12, 0.02, M.grafite, 'z', 40).translateZ(s * 0.23));
    const m2 = cilindro(0.075, 0.2, M.preto, 'z', 28); m2.position.z = 0.33; this.ombro.add(m2);          // motor do eixo 2
    this.ombro.add(cilindro(0.078, 0.02, M.grafite, 'z', 28).translateZ(0.44));
    // braço superior afunilado (seção extrudada com pontas arredondadas)
    const L1 = R.L1, rA = 0.16, rB = 0.12;
    const sb = new THREE.Shape();
    sb.moveTo(0, -rA); sb.lineTo(L1, -rB); sb.absarc(L1, 0, rB, -Math.PI / 2, Math.PI / 2, false); sb.lineTo(0, rA); sb.absarc(0, 0, rA, Math.PI / 2, Math.PI * 1.5, false);
    const gb = new THREE.ExtrudeGeometry(sb, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 24 });
    gb.translate(0, 0, -0.1);
    const braco = new THREE.Mesh(gb, M.laranja); braco.castShadow = true; braco.receiveShadow = true; this.ombro.add(braco);
    const sp = new THREE.Shape();                                                                       // rebaixo lateral (efeito de fundição)
    sp.moveTo(0.22, -0.08); sp.lineTo(L1 - 0.2, -0.06); sp.lineTo(L1 - 0.2, 0.06); sp.lineTo(0.22, 0.08); sp.closePath();
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.ShapeGeometry(sp), std({ color: 0xc9561a, roughness: 0.5 }));
      r.position.z = s * 0.121; if (s < 0) r.rotation.y = Math.PI, r.scale.x = -1;
      this.ombro.add(r);
    }
    this.ombro.add(tubo([[0.05, 0.19, 0.05], [L1 * 0.5, 0.2, 0.06], [L1 - 0.05, 0.15, 0.05]], 0.018, M.tuboPreto, 24));   // pacote de cabos

    // eixo 3: cotovelo
    this.cotovelo = new THREE.Group(); this.cotovelo.position.x = L1; this.ombro.add(this.cotovelo);
    this.cotovelo.add(cilindro(0.13, 0.34, M.laranja, 'z', 40));
    for (const s of [-1, 1]) this.cotovelo.add(cilindro(0.09, 0.02, M.grafite, 'z', 32).translateZ(s * 0.18));
    const m3 = cilindro(0.06, 0.16, M.preto, 'z', 24); m3.position.set(0, 0, -0.26); this.cotovelo.add(m3);  // motor do eixo 3
    // carcaça traseira com os motores dos eixos 4, 5 e 6
    this.cotovelo.add(rcaixa(0.36, 0.2, 0.24, 0.05, M.laranja, -0.16, 0.04, 0));
    for (const [dy, dz] of [[0.08, -0.07], [0.08, 0.07], [-0.01, 0]]) this.cotovelo.add(cilindro(0.04, 0.1, M.preto, 'x', 20).translateX(-0.37).translateY(0.04 + dy - 0.04).translateZ(dz));
    // antebraço cilíndrico afunilado
    const L2 = R.L2;
    const xTubo = L2 - 0.14;                                                                         // o tubo vai até o garfo do punho
    const ante = cilindro(0.075, xTubo - 0.06, M.laranja, 'x', 32, 0.095); ante.position.x = (xTubo + 0.06) / 2; this.cotovelo.add(ante);
    this.cotovelo.add(cilindro(0.1, 0.05, M.laranja, 'x', 32).translateX(0.08));
    // garfo do punho: ponte + duas chapas que abraçam a carcaça do eixo 5 (fica no antebraço, não gira com o punho)
    this.cotovelo.add(rcaixa(0.07, 0.13, 0.24, 0.025, M.laranja, L2 - 0.15, 0, 0));
    for (const s of [-1, 1]) {
      this.cotovelo.add(rcaixa(0.16, 0.12, 0.022, 0.008, M.laranja, L2 - 0.07, 0, s * 0.106));
      this.cotovelo.add(cilindro(0.06, 0.022, M.laranja, 'z', 32).translateX(L2).translateZ(s * 0.106));
      this.cotovelo.add(cilindro(0.032, 0.026, M.grafite, 'z', 24).translateX(L2).translateZ(s * 0.108));     // tampa do mancal do eixo 5
    }

    // punho (eixos 5 e 6): sempre com a ferramenta na vertical
    this.punho = new THREE.Group(); this.punho.position.x = L2; this.cotovelo.add(this.punho);
    this.punho.add(cilindro(0.075, 0.16, M.laranja, 'z', 32));
    for (const s of [-1, 1]) this.punho.add(cilindro(0.055, 0.015, M.grafite, 'z', 28).translateZ(s * 0.085));
    this.punho.add(cilindro(0.05, 0.05, M.laranja, 'y', 32).translateY(-0.09));
    this.punho.add(cilindro(0.048, 0.02, M.cromo, 'y', 32).translateY(-0.125));                        // flange (eixo 6)
    // ferramenta: trocador, gerador de vácuo e aranha com 3 ventosas
    const yF = -R.FERR;
    this.punho.add(cilindro(0.045, 0.03, M.aluminioEsc, 'y', 24).translateY(-0.15));
    this.punho.add(cilindro(0.02, R.FERR - 0.22, M.aluminio, 'y', 16).translateY(-0.165 - (R.FERR - 0.22) / 2));
    const gv = rcaixa(0.08, 0.05, 0.04, 0.006, M.azulPneu, 0.05, -0.18, 0); this.punho.add(gv);
    this.punho.add(tubo([[0.05, -0.155, 0.02], [0.08, -0.08, 0.06], [0.02, 0.05, 0.08]], 0.005, M.tuboAzul, 12));
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      const braco3 = caixa(0.24, 0.016, 0.03, M.aluminio, Math.cos(a) * 0.12, yF + 0.085, -Math.sin(a) * 0.12);
      braco3.rotation.y = a; this.punho.add(braco3);
      const vx = Math.cos(a) * 0.24, vz = -Math.sin(a) * 0.24;
      this.punho.add(cilindro(0.008, 0.04, M.cromo, 'y', 8).translateX(vx).translateY(yF + 0.06).translateZ(vz));
      this.punho.add(cilindro(0.016, 0.03, M.borracha, 'y', 20, 0.02).translateX(vx).translateY(yF + 0.026).translateZ(vz));   // fole da ventosa
      for (const dy of [0.018, 0.03]) this.punho.add(cilindro(0.022, 0.004, M.borracha, 'y', 20).translateX(vx).translateY(yF + dy).translateZ(vz));
      this.punho.add(cilindro(0.04, 0.012, M.borracha, 'y', 28, 0.024).translateX(vx).translateY(yF + 0.006).translateZ(vz));   // boca da ventosa
    }
    this.punho.add(cilindro(0.03, 0.03, M.aluminioEsc, 'y', 16).translateY(yF + 0.085));
    this.rotRobo = this._rotulo('Robô', G.ROBO_BASE.x, 0.95, G.ROBO_BASE.z - 0.5);
    this._ik(this.toolVis);
  }

  // Cinemática inversa: giro da base + 2 elos no plano vertical; ventosa sempre vertical (igual à versão anterior)
  _ik(tool) {
    const G = this.G, R = G.ROBO;
    const dx = tool.x - G.ROBO_BASE.x, dz = tool.z - G.ROBO_BASE.z;
    const r = Math.hypot(dx, dz);
    const h = tool.y + R.FERR - R.H;
    const d = Math.min(Math.max(Math.hypot(r, h), 0.05), R.L1 + R.L2 - 1e-3);
    const cosA = (R.L1 ** 2 + d * d - R.L2 ** 2) / (2 * R.L1 * d);
    const a1 = Math.atan2(h, r) + Math.acos(Math.min(1, Math.max(-1, cosA)));   // cotovelo para cima
    const a2 = Math.atan2(h - R.L1 * Math.sin(a1), r - R.L1 * Math.cos(a1));
    this.giro.rotation.y = Math.atan2(-dz, dx);
    this.ombro.rotation.z = a1;
    this.cotovelo.rotation.z = a2 - a1;
    this.punho.rotation.z = -a2;
  }

  // ================================================================== cabeamento aparente
  _cabos() {
    const G = this.G;
    const X = G.X_VISAO, xp = this.xPortico, hP = this.hPortico, zp = this.zPortico;
    const { x: px, z: pz } = this.painelPos;
    // câmera → braço → coluna do pórtico → piso → painel (com protetor de cabo no corredor)
    this.scene.add(tubo([[X + 0.02, hP - 0.1, 0.03], [X + 0.25, hP - 0.02, 0.05], [xp - 0.06, hP - 0.02, -0.2], [xp - 0.06, hP - 0.2, -zp + 0.05],
      [xp - 0.07, 1.2, -zp - 0.06], [xp - 0.07, 0.08, -zp - 0.06], [xp + 0.2, 0.025, -zp - 0.3], [px - 0.25, 0.025, pz + 0.45], [px - 0.25, 0.12, pz + 0.21]], 0.011, M.tuboPreto, 120));
    // motor → piso → ao longo da linha (canaleta no piso) → painel
    const zM = G.MEIA_LARG + 0.05 + 0.13 + 0.02, xM = G.X_INI - 0.19 - 0.21 + 0.03;
    const canal = (x1, x2, z) => this.scene.add(caixa(Math.abs(x2 - x1), 0.03, 0.1, M.aluminioEsc, (x1 + x2) / 2, 0.015, z));
    canal(-6.3, 2.2, -0.95);
    this.scene.add(tubo([[xM, this.yTambor + 0.17, zM + 0.075], [xM, this.yTambor + 0.1, zM + 0.16], [xM - 0.05, 0.3, zM + 0.2], [xM, 0.03, zM + 0.1],
      [-6.3, 0.03, 0.3], [-6.3, 0.035, -0.95]], 0.009, M.tuboPreto, 60));
    this.scene.add(tubo([[2.2, 0.035, -0.95], [2.35, 0.03, -1.6], [px - 0.15, 0.03, pz + 0.4], [px - 0.15, 0.12, pz + 0.21]], 0.009, M.tuboPreto, 30));
  }

  // Disco furado (6 furos + furo central); ângulos espelhados para bater com a imagem 2D
  // ================================================================== prédio fechado: só para quem está DENTRO (óculos e espelho do óculos)
  // A câmera da tela do PC olha de fora, por cima: para ela o galpão continua aberto, como sempre foi.
  // De óculos a pessoa olha para cima e para trás: aí precisa haver cobertura, paredes, portão e luminárias.
  _predio() {
    const g = new THREE.Group(); g.visible = false; this.predio = g; this.scene.add(g);
    const X0 = -15, X1 = 15, Z0 = -7.2, Z1 = 9.6, H = 9, cz = (Z0 + Z1) / 2, compZ = Z1 - Z0;
    g.userData.caixa = { x0: X0, x1: X1, z0: Z0, z1: Z1, y1: H };
    const ss = (m) => { m.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); g.add(m); return m; };
    const ondas = (c, t) => {
      c.fillStyle = 'rgba(0,0,0,0.10)'; for (let x = 0; x < t; x += 32) c.fillRect(x, 0, 2, t);
      c.fillStyle = 'rgba(255,255,255,0.18)'; for (let x = 4; x < t; x += 32) c.fillRect(x, 0, 2, t);
    };
    const telha = (cor, rx, ry) => { const tx = texRuido(cor, 0.04, 256, 3000, ondas); tx.repeat.set(rx, ry); return std({ map: tx, roughness: 0.75, metalness: 0.2 }); };
    const concreto = std({ color: 0x8c918d, roughness: 0.8 }), acoPint = std({ color: 0xa9b2ba, metalness: 0.4, roughness: 0.55 }), galv = std({ color: 0xb9c0c6, metalness: 0.6, roughness: 0.45 });
    const parede = (larg, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, H), telha('#d4d7d3', larg / 3.75, 2)); m.position.set(x, H / 2, z); m.rotation.y = ry; return ss(m); };
    parede(compZ, X0, cz, Math.PI / 2); parede(compZ, X1, cz, -Math.PI / 2); parede(X1 - X0, 0, Z1, Math.PI);
    ss(caixa(0.12, 1.1, compZ, concreto, X0 + 0.08, 0.55, cz)); ss(caixa(0.12, 1.1, compZ, concreto, X1 - 0.08, 0.55, cz));     // muretas
    ss(caixa(3.6, 1.1, 0.12, concreto, X0 + 1.8, 0.55, Z1 - 0.08)); ss(caixa(19.5, 1.1, 0.12, concreto, X1 - 9.75, 0.55, Z1 - 0.08));
    // faixa de telhas translúcidas no alto das paredes novas (entrada de luz natural)
    const translucida = new THREE.MeshBasicMaterial({ color: 0xf3f7f5, fog: false });
    const faixaLuz = (larg, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, 1.5), translucida); m.position.set(x, 6.9, z); m.rotation.y = ry; ss(m);
      for (let i = 0; i <= Math.round(larg / 3); i++) { const d = -larg / 2 + i * (larg / Math.round(larg / 3)); const mt = caixa(0.05, 1.5, 0.03, galv, 0, 6.9, 0); mt.position.set(x + Math.cos(ry) * d, 6.9, z - Math.sin(ry) * d); mt.rotation.y = ry; ss(mt); } };
    faixaLuz(compZ - 1.2, X0 + 0.02, cz, Math.PI / 2); faixaLuz(compZ - 1.2, X1 - 0.02, cz, -Math.PI / 2); faixaLuz(X1 - X0 - 1.2, 0, Z1 - 0.02, Math.PI);
    // pilares metálicos (perfil I) nas paredes novas, iguais aos da parede de fundo
    const pilar = (x, z, ry) => { const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry;
      p.add(caixa(0.36, H - 0.5, 0.05, acoPint, 0, (H - 0.5) / 2, 0)); p.add(caixa(0.05, H - 0.5, 0.4, acoPint, -0.16, (H - 0.5) / 2, 0)); p.add(caixa(0.05, H - 0.5, 0.4, acoPint, 0.16, (H - 0.5) / 2, 0));
      p.add(caixa(0.6, 0.02, 0.6, M.aco, 0, 0.01, 0)); return ss(p); };
    for (const x of [-12, -6, 0, 6, 12]) pilar(x, Z1 - 0.25, 0);
    for (const z of [-1.6, 4.0]) { pilar(X0 + 0.25, z, Math.PI / 2); pilar(X1 - 0.25, z, Math.PI / 2); }
    // cobertura: telha metálica, vigas principais (sobre cada linha de pilares) e terças
    const teto = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, compZ), telha('#c3c8c4', 8, 4)); teto.rotation.x = Math.PI / 2; teto.position.set(0, H, cz); ss(teto);
    for (const x of [-12, -6, 0, 6, 12]) { ss(caixa(0.05, 0.46, compZ, acoPint, x, H - 0.4, cz)); ss(caixa(0.26, 0.035, compZ, acoPint, x, H - 0.16, cz)); ss(caixa(0.26, 0.035, compZ, acoPint, x, H - 0.64, cz)); }
    const zTercas = []; for (let z = Z0 + 1.2; z < Z1 - 0.3; z += 2.4) { zTercas.push(z); ss(caixa(X1 - X0, 0.13, 0.06, galv, 0, H - 0.075, z)); }
    // luminárias industriais (LED linear) penduradas nas vigas principais por duas hastes
    const luz = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), corpoLum = std({ color: 0xe9ecee, metalness: 0.3, roughness: 0.5 });
    for (const x of [-6, 0, 6]) for (const z of [-3.6, 1.2, 6.0]) {
      const l = new THREE.Group(); l.position.set(x, 7.55, z);
      l.add(caixa(0.34, 0.09, 1.3, corpoLum, 0, 0, 0)); const d = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.22), luz); d.rotation.x = Math.PI / 2; d.position.y = -0.047; l.add(d);
      for (const dz of [-0.5, 0.5]) l.add(cilindro(0.006, H - 0.66 - 7.595, galv, 'y', 6).translateY((H - 0.66 - 7.595) / 2 + 0.045).translateZ(dz));
      ss(l);
    }
    // portão de enrolar (fechado) e porta de pedestres com a placa de saída, na parede da frente
    const xp = -9.3, lp = 4.6, hp = 4.6, zf = Z1 - 0.06;
    const laminas = texRuido('#8f979e', 0.03, 256, 1500, (c, t) => { c.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < t; y += 16) c.fillRect(0, y, t, 2); c.fillStyle = 'rgba(255,255,255,0.14)'; for (let y = 3; y < t; y += 16) c.fillRect(0, y, t, 2); });
    laminas.repeat.set(2, 9);
    const folha = new THREE.Mesh(new THREE.PlaneGeometry(lp, hp), std({ map: laminas, metalness: 0.5, roughness: 0.5 })); folha.rotation.y = Math.PI; folha.position.set(xp, hp / 2, zf - 0.02); ss(folha);
    for (const s of [-1, 1]) ss(caixa(0.12, hp + 0.3, 0.14, acoPint, xp + s * (lp / 2 + 0.06), (hp + 0.3) / 2, zf - 0.07));           // guias laterais
    ss(caixa(lp + 0.5, 0.42, 0.42, acoPint, xp, hp + 0.3, zf - 0.21));                                                             // caixa do rolo
    ss(caixa(lp, 0.06, 0.1, M.amarelo, xp, 0.03, zf - 0.07));                                                                       // soleira
    const xd = -5.0;
    ss(caixa(1.0, 2.15, 0.06, std({ color: 0x5d6b74, metalness: 0.3, roughness: 0.6 }), xd, 1.075, zf - 0.03));
    ss(caixa(0.9, 2.08, 0.04, std({ color: 0x2f7d4f, metalness: 0.2, roughness: 0.55 }), xd, 1.06, zf - 0.07));
    ss(caixa(0.5, 0.06, 0.07, M.inox, xd, 1.05, zf - 0.11));                                                                        // barra antipânico
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshBasicMaterial({ map: texTexto('SAÍDA', { w: 512, h: 164, fundo: '#0a7a3d', cor: '#ffffff', fonte: 'bold 96px Arial', borda: '#0a7a3d' }), fog: false }));
    placa.rotation.y = Math.PI; placa.position.set(xd, 2.42, zf - 0.07); ss(placa);
    // eletrocalha da parede do fundo, vista de perto: a da tela do PC (vista de longe) atravessa os pilares e termina no ar.
    // Para quem está dentro ela é trocada por esta: de parede a parede, na frente dos pilares, apoiada em mão-francesa em cada pilar.
    const yc = 3.2, zc = -6.36;
    ss(caixa(X1 - X0 - 0.04, 0.012, 0.3, M.inox, 0, yc - 0.034, zc));                                                             // fundo da calha
    for (const s of [-1, 1]) ss(caixa(X1 - X0 - 0.04, 0.08, 0.012, M.inox, 0, yc, zc + s * 0.15));                                  // abas
    for (const x of [-12, -6, 0, 6, 12]) {
      ss(caixa(0.05, 0.05, 0.36, galv, x, yc - 0.07, zc + 0.03));                                                                  // braço da mão-francesa
      const esc = caixa(0.04, 0.04, 0.4, galv, x, yc - 0.2, zc - 0.02); esc.rotation.x = -0.72; ss(esc);                           // escora inclinada
      ss(caixa(0.12, 0.42, 0.012, galv, x, yc - 0.2, -6.563));                                                                     // chapa presa à mesa do pilar
    }
  }

  // ================================================================== campo do Sistema de Visão (recurso da realidade virtual)
  // Desenha no ar o que a câmera enxerga: a pirâmide da lente até a esteira, a área que aparece na imagem e a janela de busca.
  // É um recurso de aula (não existe na máquina de verdade); fica azul em espera, pisca no disparo e fica verde (OK) ou vermelho (NG) por 2 s.
  _campoVisao() {
    const G = this.G, X = G.X_VISAO, yL = this.hPortico - 0.1 - 0.177, yB = G.TOPO + 0.006, ESC = 74 / 0.35;
    // a imagem tem 320 px de largura e 168 px de altura útil (entre as barras), a 211 px por metro, com o centro 6 px abaixo do meio
    const x0 = X - 160 / ESC, x1 = X + 160 / ESC, z0 = (26 - 116) / ESC, z1 = (194 - 116) / ESC, jb = G.R + 10 / ESC;
    const g = new THREE.Group(); g.visible = false; this.campo = g; this.campoLigado = false; this.scene.add(g);
    const cor = new THREE.Color(0x4aa8ff);
    this.campoFace = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.campoLinha = new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: 0.85, fog: false });
    this.campoPiso = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const A = [X, yL, 0], C = [[x0, yB, z0], [x1, yB, z0], [x1, yB, z1], [x0, yB, z1]];
    const tri = []; for (let i = 0; i < 4; i++) tri.push(...A, ...C[i], ...C[(i + 1) % 4]);
    const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.add(new THREE.Mesh(gf, this.campoFace));
    const lin = []; for (let i = 0; i < 4; i++) lin.push(...A, ...C[i], ...C[i], ...C[(i + 1) % 4]);
    for (const [a, b] of [[[X - jb, -jb], [X + jb, -jb]], [[X + jb, -jb], [X + jb, jb]], [[X + jb, jb], [X - jb, jb]], [[X - jb, jb], [X - jb, -jb]]]) lin.push(a[0], yB + 0.002, a[1], b[0], yB + 0.002, b[1]);   // janela de busca
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lin, 3)); g.add(new THREE.LineSegments(gl, this.campoLinha));
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), this.campoPiso); piso.rotation.x = -Math.PI / 2; piso.position.set((x0 + x1) / 2, yB, (z0 + z1) / 2); g.add(piso);
    for (const o of g.children) o.renderOrder = 5;
    // telão: a imagem que o controlador do Sistema de Visão vê (a mesma do monitor do painel PN-01), grande, acima da estação
    const telao = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texVisao, toneMapped: false, fog: false }));
    telao.scale.set(1.5, 1.5 * 220 / 320, 1); telao.position.set(G.X_VISAO, 3.72, -0.2); telao.renderOrder = 6; g.add(telao);
  }
  _atualizaCampo() {
    const agora = performance.now(), res = agora < (this.campoAte || 0) ? this.campoRes : null;
    const hex = res === 'OK' ? 0x22c55e : res ? 0xef4444 : 0x4aa8ff;
    this.campoFace.color.setHex(hex); this.campoLinha.color.setHex(hex); this.campoPiso.color.setHex(hex);
    this.campoFace.opacity = 0.1 + Math.min(0.45, this.flashNivel * 0.6) + (res ? 0.06 : 0);
    this.campoPiso.opacity = 0.14 + Math.min(0.5, this.flashNivel * 0.7) + (res ? 0.12 : 0);
  }

  _geoPeca(faltante) {
    const chave = String(faltante);
    if (this.geoPecas.has(chave)) return this.geoPecas.get(chave);
    const { R, ALT } = this.G;
    const s = new THREE.Shape();
    s.absarc(0, 0, R, 0, Math.PI * 2, false);
    const central = new THREE.Path(); central.absarc(0, 0, R * 0.5, 0, Math.PI * 2, true); s.holes.push(central);
    for (let i = 0; i < 6; i++) {
      if (i === faltante) continue;
      const a = -(i * Math.PI / 3 - Math.PI / 2);
      const f = new THREE.Path();
      f.absarc(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75, R * 0.14, 0, Math.PI * 2, true);
      s.holes.push(f);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: ALT - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 36 });
    g.rotateX(-Math.PI / 2);
    g.center();
    this.geoPecas.set(chave, g);
    return g;
  }

  _criarPeca(p) {
    const { R, ALT } = this.G;
    const grupo = new THREE.Group();
    const corpo = new THREE.Mesh(this._geoPeca(p.defeito === 'furo_faltante' ? p.variante : -1), M.peca);
    corpo.castShadow = true; corpo.receiveShadow = true;
    grupo.add(corpo);
    if (p.defeito === 'risco') {
      const a = p.variante * Math.PI / 6;
      const pt = (ang, rr) => new THREE.Vector3(Math.cos(ang) * R * rr, ALT / 2 + 0.002, Math.sin(ang) * R * rr);
      const curva = new THREE.QuadraticBezierCurve3(pt(a, 0.55), pt(a + 0.5, 0.85), pt(a + 0.9, 0.95));
      grupo.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 16, 0.006, 4), std({ color: 0x3a2a20, roughness: 0.9 })));
    }
    grupo.userData = { alvo: new THREE.Vector3(), ry: p.ry, id: p.id, estado: p.estado };
    grupo.rotation.y = p.ry;
    return grupo;
  }
}
