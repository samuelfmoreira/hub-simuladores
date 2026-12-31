/* Bancada CFW500 - tela "Motor por dentro": o motor de indução de gaiola em 3D a partir do modelo CAD (28 peças).
 * Controle de vista explodida (do montado ao explodido, com os mesmos deslocamentos do desenho), corte para ver por
 * dentro, rotor girando e a explicação de cada peça. Clique na peça ou no nome dela. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  /** id: [nome, grupo, o que é e para que serve] */
  const INFO = {
    '01': ['Carcaça', 'Estrutura', 'Corpo de ferro fundido com aletas e pés. Sustenta o estator, alinha as tampas e joga para o ar o calor das perdas do motor.'],
    '02': ['Núcleo do estator', 'Parte elétrica', 'Pacote de chapas finas de aço-silício com as ranhuras do enrolamento. Conduz o fluxo magnético; as chapas isoladas entre si reduzem as perdas no ferro.'],
    '03': ['Enrolamento do estator', 'Parte elétrica', 'Bobinas de cobre esmaltado das três fases, alojadas nas ranhuras. Alimentadas pela rede ou pelo inversor, criam o campo magnético girante. As pontas vão para a placa de bornes.'],
    '04': ['Gaiola de esquilo', 'Parte elétrica', 'Barras de alumínio fechadas em curto por dois anéis. O campo girante induz corrente nelas (por isso "motor de indução") e essa corrente, dentro do campo, produz o conjugado. Não tem escovas nem ligação elétrica externa.'],
    '05': ['Núcleo do rotor', 'Parte elétrica', 'Chapas de aço-silício prensadas no eixo, com as ranhuras onde ficam as barras da gaiola. Fecha o caminho do fluxo do outro lado do entreferro.'],
    '06': ['Eixo', 'Parte girante', 'Aço. Leva o conjugado do rotor até a carga, apoiado nos dois rolamentos. A ponta com rasgo de chaveta recebe a polia ou o acoplamento.'],
    '07': ['Chaveta', 'Parte girante', 'Trava a polia ou o acoplamento no eixo e transmite o conjugado.'],
    '08': ['Rolamento dianteiro 6206', 'Mancais', 'Rolamento de esferas do lado do acionamento. É o maior dos dois porque recebe o esforço da ponta do eixo (correia, acoplamento).'],
    '09': ['Rolamento traseiro 6205', 'Mancais', 'Rolamento de esferas do lado do ventilador. Junto com o dianteiro mantém o rotor centrado: o entreferro tem só décimos de milímetro.'],
    '10': ['Tampa dianteira', 'Estrutura', 'Fecha a carcaça do lado do acionamento e aloja o rolamento dianteiro. O encaixe na carcaça é o que centraliza o rotor dentro do estator.'],
    '11': ['Ventilador', 'Ventilação', 'Preso na ponta traseira do eixo, sopra ar sobre as aletas da carcaça. Como gira junto com o motor, em baixa rotação com inversor ele ventila pouco: por isso a proteção de sobrecarga é mais baixa em baixa velocidade (P0157, P0158) ou usa-se ventilação independente (P0406).'],
    '12': ['Anel elástico', 'Ventilação', 'Anel de retenção que trava o ventilador no eixo.'],
    '13': ['Arruela ondulada', 'Mancais', 'Mola que dá pré-carga axial no rolamento traseiro. Tira a folga, reduz ruído e deixa o eixo dilatar com o calor.'],
    '14': ['Tampa traseira', 'Estrutura', 'Fecha a carcaça do lado do ventilador e aloja o rolamento traseiro.'],
    '15': ['Parafusos M6 das tampas', 'Fixação', 'Oito parafusos que prendem as duas tampas na carcaça.'],
    '16': ['Tampa defletora', 'Ventilação', 'Chapa que protege o ventilador e direciona o ar para as aletas. A grade traseira é a entrada de ar: não pode ficar obstruída.'],
    '17': ['Parafusos M5 da defletora', 'Fixação', 'Quatro parafusos que prendem a tampa defletora.'],
    '18': ['Anel V-ring', 'Vedação', 'Vedação de borracha no eixo. Impede a entrada de pó e respingos pelo rolamento (grau de proteção IP55).'],
    '19': ['Olhal M8', 'Estrutura', 'Ponto de içamento para transportar o motor.'],
    '20': ['Caixa de ligação', 'Ligação elétrica', 'Abriga a placa de bornes, no topo da carcaça. É aqui que chegam os cabos U, V, W e o terra.'],
    '21': ['Parafusos M5 da caixa', 'Fixação', 'Prendem a caixa de ligação na carcaça.'],
    '22': ['Placa de bornes', 'Ligação elétrica', 'Seis bornes: U1, V1, W1 de um lado e W2, U2, V2 do outro, que são o começo e o fim de cada fase do enrolamento. A ordem cruzada é para as pontes de triângulo ficarem retas.'],
    '23': ['Pontes de ligação', 'Ligação elétrica', 'Três chapinhas de latão. Ligadas na vertical (U1–W2, V1–U2, W1–V2) fecham o motor em triângulo, para a menor tensão da placa. As três em linha, juntando W2, U2 e V2, fecham em estrela, para a maior tensão.'],
    '24': ['Junta de vedação', 'Vedação', 'Veda a tampa da caixa de ligação contra pó e umidade.'],
    '25': ['Tampa da caixa', 'Ligação elétrica', 'Fecha a caixa de ligação. Só se abre com o motor desenergizado.'],
    '26': ['Parafusos da tampa da caixa', 'Fixação', 'Quatro parafusos M5 que prendem a tampa da caixa de ligação.'],
    '27': ['Prensa-cabo M20', 'Ligação elétrica', 'Entrada do cabo de alimentação. Aperta o cabo, veda a caixa e alivia o esforço nos bornes.'],
    '28': ['Placa de identificação', 'Estrutura', 'Traz os dados que vão para o inversor: potência, tensões de triângulo e estrela, corrente, rotação, frequência, cos φ e rendimento (P0399 a P0407).'],
  };
  const GIRA = { '04': 1, '05': 1, '06': 1, '07': 1, '11': 1, '12': 1, '18': 1 }, INTEIRO = { '04': 1, '05': 1, '06': 1, '07': 1, '08': 1, '09': 1, '11': 1, '12': 1, '13': 1, '18': 1 };   // no corte, o rotor e os rolamentos ficam inteiros
  const METAL = { '02': 0.2, '05': 0.2, '06': 0.75, '07': 0.7, '08': 0.8, '09': 0.8, '12': 0.7, '13': 0.7, '15': 0.7, '17': 0.7, '19': 0.6, '21': 0.7, '23': 0.85, '26': 0.7, '28': 0.6, '04': 0.6, '03': 0.5 };

  /** Monta o motor CAD em grupos three.js (coordenadas do CAD, em mm, eixo em X e Z para cima). As malhas são feitas uma vez e
   *  reaproveitadas pela bancada e pela tela "Motor por dentro". Devolve { raiz, rotor (o que gira), partes{id}, malhas }. */
  let geos = null;
  SIM.motorCadPartes = function (T) {
    const M = SIM.MOTORCAD;
    if (!geos) { const bin = Uint8Array.from(atob(M.b64), (c) => c.charCodeAt(0)).buffer; geos = M.pecas.map((p) => { const q = new Int16Array(bin, p.o, p.nv * 3), pos = new Float32Array(p.nv * 3); for (let i = 0; i < q.length; i++) pos[i] = q[i] / M.escala;
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(new T.BufferAttribute(new Uint16Array(bin, p.oi, p.nt * 3), 1)); geo.computeVertexNormals(); geo.computeBoundingBox(); return geo; }); }
    const raiz = new T.Group(), rotor = new T.Group(), partes = {}, malhas = []; raiz.add(rotor);
    M.pecas.forEach((p, i) => {
      const id = p.n.slice(0, 2), geo = geos[i];
      const P = partes[id] || (partes[id] = { id, grupo: new T.Group(), off: new T.Vector3(p.d[0], p.d[1], p.d[2]), caixa: new T.Box3(), mat: new T.MeshStandardMaterial({ color: new T.Color().setRGB(p.c[0], p.c[1], p.c[2]), roughness: METAL[id] ? 0.42 : 0.62, metalness: METAL[id] || 0.12, side: T.DoubleSide, emissive: 0xffb300, emissiveIntensity: 0 }) });
      if (!P.grupo.parent) (GIRA[id] ? rotor : raiz).add(P.grupo);
      const m = new T.Mesh(geo, P.mat); m.userData.id = id; P.grupo.add(m); P.caixa.union(geo.boundingBox); malhas.push(m);
    });
    for (const id of ['01', '10', '14', '16', '20', '25']) if (partes[id]) { const m = partes[id].mat; m.color.setHex(0x2a5a7c); m.roughness = 0.46; m.metalness = 0.12; }     // W22 IR3 Premium: azul RAL 5009 (catálogo WEG 50025536)
    for (const id in partes) { const c = partes[id].mat.color; if (c.r + c.g + c.b < 0.12) c.setRGB(0.09, 0.1, 0.115); }     // em preto puro as peças escuras somem no fundo
    return { raiz, rotor, partes, malhas, GIRA, INTEIRO };
  };

  SIM.criaPecas = function (raiz) {
    const $ = (s) => raiz.querySelector(s), T = g.THREE, M = SIM.MOTORCAD, lim = (v, a, b) => Math.max(a, Math.min(b, v)), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const est = { aberto: false, t: 0, alvo: 0, corte: false, gira: false, sel: null, rot: 0, rotulos: true };
    let v3 = null, falhou = false;
    function cria() {
      const cv = $('#mpCanvas'); let rd; try { rd = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return null; }
      rd.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2)); rd.outputColorSpace = T.SRGBColorSpace; rd.localClippingEnabled = true;
      const sc = new T.Scene(); sc.background = new T.Color(0x10161b); const cam = new T.PerspectiveCamera(32, 1, 20, 30000);
      sc.add(new T.HemisphereLight(0xffffff, 0x4a5560, 2.1)); const d1 = new T.DirectionalLight(0xffffff, 2.3); d1.position.set(600, 900, 800); sc.add(d1); const d2 = new T.DirectionalLight(0xcfe0ff, 0.9); d2.position.set(-700, 300, -500); sc.add(d2);
      const cad = SIM.motorCadPartes(T), mundo = cad.raiz, rotor = cad.rotor, partes = cad.partes, malhas = cad.malhas, plano = new T.Plane(new T.Vector3(0, 0, -1), 0);
      mundo.rotation.x = -Math.PI / 2; sc.add(mundo);                     // CAD: Z para cima -> three: Y para cima
      const cm = { az: 0.75, el: 0.34, d: 1500, alvo: new T.Vector3(0, 20, 0) }; let arr = null, moveu = false;
      const ray = new T.Raycaster(), ndc = new T.Vector2();
      cv.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY, b: e.button }; moveu = false; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { if (!arr) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (Math.abs(dx) + Math.abs(dy) > 3) moveu = true; if (arr.b === 2 || e.shiftKey) { cm.pan = (cm.pan || 0) - dx * cm.d * 0.0012; } else { if (!cm.manual) { cm.az -= 0.42 * est.t; cm.manual = true; } cm.az -= dx * 0.008; cm.el = lim(cm.el + dy * 0.008, -1.3, 1.4); } arr.x = e.clientX; arr.y = e.clientY; });
      cv.addEventListener('pointerup', (e) => { const a = arr; arr = null; if (!a || moveu) return; const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
        const h = ray.intersectObjects(malhas, false).find((x) => !(est.corte && !INTEIRO[x.object.userData.id] && plano.distanceToPoint(x.point) < 0)); seleciona(h ? h.object.userData.id : null); });
      cv.addEventListener('pointercancel', () => { arr = null; }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('wheel', (e) => { e.preventDefault(); cm.zoom = lim((cm.zoom || 1) * (e.deltaY > 0 ? 1.1 : 0.9), 0.35, 2.5); }, { passive: false });
      cv.addEventListener('dblclick', () => { cm.az = 0.75; cm.el = 0.34; cm.zoom = 1; cm.pan = 0; cm.manual = false; });
      const tmp = new T.Vector3(), c3 = new T.Vector3();
      return {
        partes, cm,
        desenha(dt) {
          const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; if (rd.domElement.width !== Math.round(w * rd.getPixelRatio()) || rd.domElement.height !== Math.round(h * rd.getPixelRatio())) { rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
          est.t += (est.alvo - est.t) * Math.min(1, dt * 5); if (Math.abs(est.alvo - est.t) < 0.0005) est.t = est.alvo;
          if (est.gira) est.rot += dt * 1.6; rotor.rotation.x = est.rot;
          // enquadra: o motor explodido tem quase 2 m de comprimento
          let x0 = 1e9, x1 = -1e9, z1 = -1e9; for (const id in partes) { const P = partes[id]; P.grupo.position.copy(P.off).multiplyScalar(est.t); x0 = Math.min(x0, P.caixa.min.x + P.off.x * est.t); x1 = Math.max(x1, P.caixa.max.x + P.off.x * est.t); z1 = Math.max(z1, P.caixa.max.z + P.off.z * est.t); }
          // aberto, o motor é comprido: a câmera vai para uma vista mais de lado (até o usuário girar por conta própria) e a distância acompanha a largura
          const az = cm.manual ? cm.az : cm.az - 0.42 * est.t, larg = x1 - x0, alt = z1 + 100, tg = Math.tan(cam.fov * Math.PI / 360);
          const d = Math.max((larg * Math.abs(Math.cos(az)) / 2 + 150) / (tg * cam.aspect), (alt / 2 + 110) / tg, 520) * 1.06 * (cm.zoom || 1), ce = Math.cos(cm.el);
          cm.alvo.set((x0 + x1) / 2 + (cm.pan || 0), (z1 - 100) / 2, 0);
          cam.position.set(cm.alvo.x + d * Math.sin(az) * ce, cm.alvo.y + d * Math.sin(cm.el), cm.alvo.z + d * Math.cos(az) * ce); cam.lookAt(cm.alvo);
          for (const id in partes) { const P = partes[id]; P.mat.clippingPlanes = est.corte && !INTEIRO[id] ? [plano] : []; P.mat.emissiveIntensity = est.sel === id ? 0.55 : 0; }
          rd.render(sc, cam);
          // balões com o número de cada peça
          const cx = $('#mpRotulos'), mostra = est.rotulos && est.t > 0.35; cx.hidden = !mostra;
          if (mostra) for (const id in partes) { const P = partes[id], el = P.rot || (P.rot = cx.appendChild(Object.assign(document.createElement('button'), { className: 'mp-balao', textContent: String(+id) }))); el.dataset.id = id;
            P.caixa.getCenter(c3); c3.z = P.caixa.max.z; if (GIRA[id]) c3.y = 0; c3.add(tmp.copy(P.off).multiplyScalar(est.t)); c3.z += 26; c3.applyMatrix4(mundo.matrixWorld).project(cam);
            el.style.left = ((c3.x + 1) / 2 * w) + 'px'; el.style.top = ((1 - c3.y) / 2 * h) + 'px'; el.classList.toggle('sel', est.sel === id); el.hidden = c3.z > 1; }
        },
      };
    }
    // ---------------------------------------------------------------- lista de peças e explicação
    const ids = Object.keys(INFO).sort();
    $('#mpLista').innerHTML = ids.map((id) => `<button data-id="${id}"><b>${+id}</b><span>${esc(INFO[id][0])}</span><small>${esc(INFO[id][1])}</small></button>`).join('');
    function seleciona(id) {
      est.sel = id; raiz.querySelectorAll('#mpLista button').forEach((b) => b.classList.toggle('sel', b.dataset.id === id));
      const n = id ? M.pecas.filter((p) => p.n.slice(0, 2) === id).length : 0;
      $('#mpInfo').innerHTML = id ? `<b>${+id} · ${esc(INFO[id][0])}</b><small>${esc(INFO[id][1])}${n > 1 ? ` · ${n} peças iguais` : ''}</small><p>${esc(INFO[id][2])}</p>` : '<b>Clique em uma peça</b><p>No desenho, nos balões numerados ou na lista ao lado. Arraste para girar o motor, use a roda do mouse para aproximar e o botão direito para deslocar.</p>';
      if (id) { const b = raiz.querySelector(`#mpLista button[data-id="${id}"]`); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }
    }
    const sinc = () => { $('#mpExpl').value = Math.round(est.alvo * 100); $('#mpExplV').textContent = Math.round(est.alvo * 100) + ' %'; $('#mpCorte').classList.toggle('ativa', est.corte); $('#mpGira').classList.toggle('ativa', est.gira); $('#mpBal').classList.toggle('ativa', est.rotulos); };
    raiz.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.id) seleciona(b.dataset.id === est.sel && b.closest('#mpLista') ? null : b.dataset.id);
      else if (b.dataset.ex !== undefined) est.alvo = +b.dataset.ex;
      else if (b.id === 'mpCorte') est.corte = !est.corte; else if (b.id === 'mpGira') est.gira = !est.gira; else if (b.id === 'mpBal') est.rotulos = !est.rotulos; else if (b.id === 'mpFechar') return api.fechar(); else return;
      sinc();
    });
    $('#mpExpl').oninput = (e) => { est.alvo = est.t = e.target.value / 100; sinc(); };
    const api = {
      get aberto() { return est.aberto; },
      abrir(o) { est.aberto = true; raiz.hidden = false; if (o && o.t !== undefined) est.alvo = o.t; seleciona(est.sel); sinc(); },
      fechar() { est.aberto = false; raiz.hidden = true; },
      quadro(dt) { if (!est.aberto) return; if (!v3 && !falhou) { v3 = cria(); if (!v3) { falhou = true; $('#mpInfo').innerHTML = '<b>Não foi possível abrir o 3D neste navegador.</b>'; } } if (v3) v3.desenha(dt); },
      estado: () => Object.assign({ pecas: v3 ? Object.keys(v3.partes).length : 0 }, est), seleciona,
    };
    return api;
  };
  SIM.PECAS_INFO = INFO; SIM.PECAS_GIRA = GIRA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
