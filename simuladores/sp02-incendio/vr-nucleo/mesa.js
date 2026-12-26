// Núcleo da realidade virtual: a MESA DE COMANDOS do óculos.
// Igual para qualquer simulador do HUB (o mestre é um arquivo único). Sem dependências: recebe o THREE de quem chama.
//
// É um "tablet" preso ao corpo, abaixo da linha do olhar, com os botões do equipamento. Quem diz quais são os botões, o texto e o
// valor de cada um é a TELA DO PC (pc.js + comandos.js). Apertar aqui aciona o botão DE VERDADE da tela do PC.
//
//   abrir    tecla C no PC, ou baixar um pouco o olhar e ficar olhando a aba "Comandos" (pelo PC: mirar nela e clicar)
//   acionar  pelo PC: mirar e apertar Espaço ou a rodinha do mouse · pelo olhar: ficar olhando 0,9 s
//   segurar  botão "de segurar" vale enquanto o clique estiver apertado (PC) ou enquanto o olhar ficar nele; tirou a mira, soltou
//   fechar   tecla C de novo, ou o botão "Fechar" da própria mesa
//
// A mesa anda e vira junto com o corpo; a cabeça continua livre para olhar a cena por cima dela.
//
// O que a tela do PC publica (evento "m" de /api/vr/fluxo):
//   { titulo, ok, paginas: [ { nome, col, lcd, visor, itens } ] }
//   lcd    (opcional) mostrador grande: { pri, sec, un, selos: [[texto, aceso]], barra: 0 a 1, pisca, apagado, fundo, tinta }
//   visor  (opcional) até 4 linhas de texto
//   itens  botões em grade de "col" colunas: { id, tipo, txt, val, on, cor, hab, led, w, quebra }
//          tipo: "toque" · "segura" · "num" (valor com − e +) · "txt" (só texto)

const L = 1280, A = 860;                          // desenho da mesa, em pontos
const LARG = 1.0, ALT = LARG * A / L;             // tamanho da mesa, em metros
const DIST = 1.02, ELEV = -27 * Math.PI / 180;    // a 1 m do rosto, 27° abaixo do horizonte: a cena à frente fica livre
const ABA_L = 0.36, ABA_A = ABA_L * 120 / 420, ABA_DIST = 1.05, ABA_ELEV = -44 * Math.PI / 180;
const ABA_APARECE = -24 * Math.PI / 180, ABA_SOME = -53 * Math.PI / 180;   // mais abaixo que isso é o menu do olhar (pés)
const T_OLHAR = 0.9, T_ABA = 0.9;                 // segundos de olhar para acionar
const T_RENOVA = 250, T_PULSO = 140;              // ms: renovação do botão de segurar · duração mínima de um toque nele
const FORA = 0.9;                                 // rad: mesa aberta, mas a pessoa virou a cabeça para longe dela
const COR = { verde: '#1f8a3f', vermelho: '#b3261e', azul: '#0a5fb4', amarelo: '#9a6b00', preto: '#20272e', cinza: '#3c4853', branco: '#e8ebee' };
const FONTE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', MONO = '"Courier New", Courier, monospace';

/**
 * @param op.THREE, op.rig (corpo), op.cabeca (grupo da cabeça, filho do corpo), op.olhar() → { yaw, pitch } da cabeça dentro do corpo
 * @param op.modo() 'vr' | 'mono' | null     @param op.dica(texto, segundos)     @param op.sala
 * @param op.soNoClique() true quando quem comanda é o PC: olhar não aciona nada, só o clique
 */
export function criarMesa({ THREE, rig, cabeca, olhar, modo, dica = () => {}, sala = '', soNoClique = () => false }) {
  let M = null, rede = true, versao = 0;          // o que a tela do PC publicou; há ligação com o servidor?
  let pag = 0, aberta = false, opac = 0, alvos = [], hit = null;
  let voltou = false; let foco = '', tFoco = 0, travado = '';         // botão na mira, há quanto tempo, e o que não conta até a mira sair
  let seg = null, nAperto = 0;                    // botão de segurar apertado agora: { id, k, porClique, t0, tRen, indo }
  let piscou = '', tPisca = 0, assinatura = '';
  let abaOn = 0, tAba = 0, abaTravada = false;
  const dono = Math.random().toString(36).slice(2, 12) || 'oculos';

  // ---------------------------------------------------------------- as peças 3D: a mesa, a aba "Comandos" e o ponto da mira
  const tela = (l, a) => { const c = document.createElement('canvas'); c.width = l; c.height = a; const t = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; else if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;   /* three.js antigo (r128) */ t.anisotropy = 4; return { c, t, x: c.getContext('2d') }; };
  const plano = (t, l, a, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = ordem; return m; };
  const naFrente = (m, elev, dist) => { m.position.set(0, Math.sin(elev) * dist, -Math.cos(elev) * dist); m.rotation.x = elev; };
  const g = new THREE.Group(); g.visible = false; rig.add(g);
  const T = tela(L, A), B = plano(T.t, LARG, ALT, 1006); naFrente(B, ELEV, DIST); g.add(B);
  const gA = new THREE.Group(); gA.visible = false; rig.add(gA);
  const TA = tela(420, 120), aba = plano(TA.t, ABA_L, ABA_A, 1005); naFrente(aba, ABA_ELEV, ABA_DIST); gA.add(aba);
  const ponto = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.012, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  ponto.position.z = -0.9; ponto.renderOrder = 1010; ponto.visible = false; cabeca.add(ponto);

  // ---------------------------------------------------------------- desenho
  const caixa = (x, a, b, l, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + l, b, a + l, b + h, r); x.arcTo(a + l, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + l, b, r); x.closePath(); };
  /** texto centrado que sempre cabe: tenta em uma linha; se não couber, quebra em duas; por último, diminui a letra */
  function texto(x, t, cx, cy, larg, f, o = {}) {
    const peso = o.peso || 700, min = o.min || 24, fonte = (k) => { x.font = `${peso} ${k}px ${FONTE}`; }, mede = (s) => x.measureText(s).width;
    x.fillStyle = o.cor || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; t = String(t === undefined || t === null ? '' : t); fonte(f);
    if (mede(t) > larg && t.includes(' ') && o.linhas !== 1) {
      const p = t.split(' '); let melhor = 1, dif = 1e9;
      for (let i = 1; i < p.length; i++) { const d = Math.abs(mede(p.slice(0, i).join(' ')) - mede(p.slice(i).join(' '))); if (d < dif) { dif = d; melhor = i; } }
      const ls = [p.slice(0, melhor).join(' '), p.slice(melhor).join(' ')]; let k = Math.min(f, o.f2 || 38); fonte(k);
      while (Math.max(mede(ls[0]), mede(ls[1])) > larg && k > min) { k -= 2; fonte(k); }
      ls.forEach((s, i) => x.fillText(s, cx, cy + (i - 0.5) * k * 1.12, larg)); return;
    }
    while (mede(t) > larg && f > min) { f -= 2; fonte(f); }
    x.fillText(t, cx, cy, larg);
  }
  function aviso() {
    if (!rede) return 'Sem ligação com o PC. Confira o Wi-Fi.';
    if (!M) return 'Abra o simulador na tela do PC: os comandos aparecem aqui.';
    if (M.ok === false) return 'Os comandos pelo óculos estão desligados na tela do PC.';
    return M.paginas.length ? '' : 'Este simulador não tem comandos para o óculos.';
  }
  function desenha(prog) {
    const agora = performance.now(), pisca = agora - tPisca < 260 ? piscou : '', P = M && M.paginas[pag], fase = P && P.lcd && P.lcd.pisca ? Math.floor(agora / 450) % 2 : 0;
    const nova = [versao, pag, foco, Math.round(prog * 14), seg && seg.id, pisca, fase].join('|'); if (nova === assinatura) return; assinatura = nova;
    const x = T.x; alvos = []; x.clearRect(0, 0, L, A);
    x.fillStyle = 'rgba(12,16,21,.94)'; caixa(x, 4, 4, L - 8, A - 8, 34); x.fill(); x.lineWidth = 5; x.strokeStyle = '#5b6b7c'; caixa(x, 4, 4, L - 8, A - 8, 34); x.stroke();
    /** um botão: desenha e guarda o retângulo para a mira */
    const botao = (id, a, b, l, h, o = {}) => {
      const naMira = foco === id, aceso = o.on || (seg && seg.id === id) || pisca === id, r = o.r || 18; alvos.push({ id, a, b, l, h, o });
      x.globalAlpha = o.hab === false ? 0.38 : 1;
      x.fillStyle = COR[o.cor] || (aceso ? COR.verde : '#27313b'); caixa(x, a, b, l, h, r); x.fill();
      if (o.cor && aceso) { x.fillStyle = 'rgba(255,255,255,.24)'; caixa(x, a, b, l, h, r); x.fill(); }
      x.lineWidth = naMira ? 9 : aceso ? 5 : 3; x.strokeStyle = naMira ? '#ffd84d' : aceso ? '#c9ffd6' : '#6b7a88'; caixa(x, a, b, l, h, r); x.stroke();
      const cor = o.cor === 'branco' ? '#12171c' : '#fff', cor2 = o.cor === 'branco' ? '#33404a' : o.cor ? '#fff' : '#bfe0ff', u = l - 24;
      if (o.sub !== undefined && o.sub !== '') { texto(x, o.txt, a + l / 2, b + h * 0.35, u, Math.min(o.f || 40, h * 0.34), { cor, linhas: 1 }); texto(x, o.sub, a + l / 2, b + h * 0.72, u, Math.min(34, h * 0.27), { peso: 600, cor: cor2, linhas: 1 }); }
      else texto(x, o.txt, a + l / 2, b + h / 2, u, Math.min(o.f || 44, h * 0.5), { cor });
      if (o.led !== undefined) { x.fillStyle = o.led ? '#4dff7c' : '#4a555f'; x.beginPath(); x.arc(a + 24, b + 24, 10, 0, 7); x.fill(); }
      if (naMira && prog > 0) { x.fillStyle = '#7dffa0'; caixa(x, a + 14, b + h - 20, Math.max(12, (l - 28) * Math.min(1, prog)), 10, 5); x.fill(); }
      x.globalAlpha = 1;
    };
    // cabeçalho: as páginas (ou o título) e o botão de fechar
    const n = M ? M.paginas.length : 0, lx = 150, disp = L - 48 - lx - 12;
    botao('#x', L - 24 - lx, 22, lx, 84, { txt: 'Fechar', f: 34, cor: 'cinza' });
    if (n > 1) M.paginas.forEach((p, i) => botao('#p' + i, 24 + i * (disp / n), 22, disp / n - 12, 84, { txt: p.nome, f: 36, on: i === pag }));
    else texto(x, (P && P.nome) || (M && M.titulo) || 'Mesa de comandos', 24 + disp / 2, 64, disp - 30, 44);
    const msg = aviso(); if (msg || !P) { texto(x, msg, L / 2, A / 2 + 30, L - 200, 46, { peso: 600, cor: '#ffd27a', f2: 46 }); T.t.needsUpdate = true; return; }
    let y = 124;
    // mostrador grande (o display do equipamento)
    if (P.lcd) {
      const v = P.lcd, h = 236, tinta = v.tinta || '#14210f';
      x.fillStyle = v.apagado ? '#39402f' : v.fundo || '#b9c6a4'; caixa(x, 24, y, L - 48, h, 16); x.fill(); x.lineWidth = 6; x.strokeStyle = '#0a0c0e'; caixa(x, 24, y, L - 48, h, 16); x.stroke();
      if (!v.apagado) {
        const selos = v.selos || [], passo = Math.min(132, (L - 108) / Math.max(1, selos.length));
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 32px ${FONTE}`; x.fillStyle = tinta;
        selos.forEach((s, i) => { x.globalAlpha = s[1] ? 1 : 0.13; x.fillText(String(s[0]), 54 + i * passo, y + 36, passo - 12); }); x.globalAlpha = 1;
        x.font = `600 60px ${MONO}`; x.fillText(String(v.sec === undefined ? '' : v.sec), 54, y + 142, 400);
        x.textAlign = 'right'; x.font = `700 136px ${MONO}`; x.globalAlpha = fase ? 0.25 : 1; x.fillText(String(v.pri === undefined ? '' : v.pri), L - 196, y + 138, 560); x.globalAlpha = 1;
        x.textAlign = 'left'; x.font = `600 46px ${FONTE}`; x.fillText(String(v.un || ''), L - 178, y + 172, 130);
        if (typeof v.barra === 'number') for (let i = 0; i < 10; i++) { x.globalAlpha = i < Math.round(v.barra * 10) ? 1 : 0.13; x.fillRect(54 + i * 44, y + h - 34, 36, 14); } x.globalAlpha = 1;
      }
      y += h + 14;
    }
    // linhas de texto
    if (P.visor && P.visor.length) {
      const ls = P.visor.slice(0, 4), f = ls.length > 3 ? 32 : 36, h = 22 + ls.length * f * 1.3;
      x.fillStyle = '#05070a'; caixa(x, 24, y, L - 48, h, 12); x.fill(); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#9ff0b4';
      ls.forEach((t, i) => { let k = f; x.font = `600 ${k}px ${FONTE}`; while (x.measureText(t).width > L - 100 && k > 26) { k -= 1; x.font = `600 ${k}px ${FONTE}`; } x.fillText(String(t), 48, y + 12 + (i + 0.5) * f * 1.3, L - 100); });
      y += h + 14;
    }
    // botões em grade
    const C = Math.max(1, Math.min(8, P.col || 4)), cel = (L - 48 + 12) / C; let cx = 0, lin = 0;
    const pos = P.itens.map((it) => { const w = Math.min(C, it.w || (it.tipo === 'num' ? 2 : 1)); if (it.quebra || cx + w > C) { if (cx) lin++; cx = 0; } const p = { cx, lin, w }; cx += w; return p; });
    const h = Math.min(172, (A - 12 - y) / (lin + 1));
    P.itens.forEach((it, i) => {
      const p = pos[i], a = 24 + p.cx * cel, b = y + p.lin * h, l = p.w * cel - 12, hh = h - 12;
      if (it.tipo === 'num') {
        const k = Math.min(150, l * 0.27), meio = a + l / 2, u = l - 2 * k - 20;
        botao(it.id + '-', a, b, k, hh, { txt: '−', f: 72, hab: it.hab, rep: true }); botao(it.id + '+', a + l - k, b, k, hh, { txt: '+', f: 72, hab: it.hab, rep: true });
        texto(x, it.txt, meio, b + hh * 0.28, u, 32, { peso: 600, cor: '#c5d0d7', linhas: 1 }); texto(x, it.val, meio, b + hh * 0.68, u, Math.min(50, hh * 0.42), { linhas: 1 });
      } else if (it.tipo === 'txt') texto(x, it.txt, a + l / 2, b + hh / 2, l, 34, { peso: 600, cor: '#c5d0d7' });
      else botao(it.id, a, b, l, hh, { txt: it.txt, sub: it.val, on: it.on, cor: it.cor, hab: it.hab, segura: it.tipo === 'segura', led: it.led });
    });
    T.t.needsUpdate = true;
  }
  { const x = TA.x; x.fillStyle = 'rgba(90,63,192,.95)'; caixa(x, 4, 4, 412, 112, 30); x.fill(); x.lineWidth = 5; x.strokeStyle = '#d9ceff'; caixa(x, 4, 4, 412, 112, 30); x.stroke(); texto(x, 'Comandos', 210, 62, 380, 58); TA.t.needsUpdate = true; }

  // ---------------------------------------------------------------- mira: o raio do olhar contra um plano
  const mi = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), qt = new THREE.Quaternion();
  function bate(m, l, a) {
    m.updateWorldMatrix(true, false); mi.copy(m.matrixWorld).invert(); cabeca.updateWorldMatrix(true, false);
    cabeca.getWorldPosition(o); d.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qt)).add(o).applyMatrix4(mi); o.applyMatrix4(mi); d.sub(o);
    if (d.z >= -1e-6 || o.z <= 0) return null;
    const t = -o.z / d.z, x = o.x + d.x * t, y = o.y + d.y * t;
    return Math.abs(x) < l / 2 && Math.abs(y) < a / 2 ? { x: x / l + 0.5, y: 0.5 - y / a } : null;
  }
  const difAng = (a, b) => { let v = a - b; while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; };

  // ---------------------------------------------------------------- acionar: o pedido vai ao servidor, que repassa à tela do PC
  function envia(id, f, k) {
    return fetch('api/vr/acao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sala, id, f, k, o: dono }), keepalive: f === 'x' })
      .then((r) => r.json()).then((r) => { if (!r.ok && f !== 'x') { dica(r.erro || 'O PC recusou o comando.', 5); return false; } return true; })
      .catch(() => { if (f !== 'x') dica('Sem ligação com o PC.', 5); return false; });
  }
  function solta() { if (!seg) return; const s = seg; seg = null; envia(s.id, 'x', s.k); }
  function toca(a, porClique) {
    piscou = a.id; tPisca = performance.now();
    if (a.id === '#x') { fecha(); return; }
    if (a.id.startsWith('#p')) { pag = Number(a.id.slice(2)); travado = a.id; return; }
    if (!a.o.segura) { envia(a.id, 't', 0); return; }
    solta(); const s = seg = { id: a.id, k: ++nAperto, porClique, t0: performance.now(), tRen: performance.now(), indo: true };
    envia(s.id, 's', s.k).then((certo) => { s.indo = false; if (!certo && seg === s) seg = null; });
  }
  function abre() { aberta = true; g.rotation.y = olhar().yaw; foco = ''; tFoco = 0; travado = '*'; assinatura = ''; }   // "*": o que já estiver na mira ao abrir não conta
  function fecha() { solta(); aberta = false; }
  const tem = () => !!(M && M.paginas.length);
  const foraDaVista = () => aberta && Math.abs(difAng(olhar().yaw, g.rotation.y)) > FORA;

  return {
    /** o que a tela do PC publicou (null = a tela do PC fechou) */
    receber(m) { const antes = !!(M && M.ok !== false); M = m && Array.isArray(m.paginas) ? m : null; versao++; if (!antes && M && M.ok !== false) voltou = true;   /* os comandos voltaram com o olhar parado num botão: ele não conta até o olhar sair */ if (!M || pag >= M.paginas.length) pag = 0; if (!M || M.ok === false) solta(); },
    /** a ligação com o servidor caiu ou voltou */
    rede(v) { if (rede === !!v) return; rede = !!v; versao++; if (!rede) seg = null; },
    tem, aberta: () => aberta, fecha,
    /** a mira está na mesa ou na aba? (o simulador não deve acionar os alvos da cena que ficam atrás) */
    mirando: () => (aberta && !!hit) || tAba > 0,
    /** tecla C: abre, fecha, ou traz para a frente se a pessoa virou para longe dela */
    alterna() { if (!aberta || foraDaVista()) abre(); else fecha(); },
    /** Espaço ou rodinha do mouse: aperta o que está na mira. Devolve true se o clique era da mesa */
    clica() {
      if (tAba > 0 || (abaOn > 0.5 && bate(aba, ABA_L, ABA_A))) { abre(); return true; }
      if (!aberta || !hit) return false;
      const a = alvos.find((q) => q.id === foco); if (a && a.o.hab !== false) toca(a, true);
      return true;
    },
    /** a cada quadro: o botão de clicar está apertado agora? (solta o botão de segurar quando o dedo sai) */
    apertado(v) { if (seg && seg.porClique && !v && performance.now() - seg.t0 > T_PULSO) solta(); },
    /** a cada quadro. menuAberto: o menu do olhar do simulador está na tela (a mesa espera) */
    quadro(dt, menuAberto) {
      const em = !!modo(), ol = olhar(), soClique = soNoClique(); if (!em && aberta) fecha();
      g.position.y = gA.position.y = cabeca.position.y;
      // a aba "Comandos": aparece quando o olhar desce um pouco; some com a mesa aberta e à vista
      const quer = em && tem() && (!aberta || foraDaVista()) && !menuAberto && ol.pitch < ABA_APARECE && ol.pitch > ABA_SOME;
      if (quer && (abaOn < 0.05 || Math.abs(difAng(ol.yaw, gA.rotation.y)) > 0.5)) { gA.rotation.y = ol.yaw; abaOn = Math.min(abaOn, 0.05); abaTravada = false; }
      abaOn += ((quer ? 1 : 0) - abaOn) * Math.min(1, 10 * dt); gA.visible = abaOn > 0.03; aba.material.opacity = abaOn;
      const naAba = quer && abaOn > 0.5 && !!bate(aba, ABA_L, ABA_A);
      if (naAba && !abaTravada) { tAba += dt; if (!soClique && tAba > T_ABA) { tAba = 0; abaTravada = true; abre(); } } else { tAba = 0; if (!naAba) abaTravada = false; }
      // a mesa
      opac += ((aberta && em ? 1 : 0) - opac) * Math.min(1, 12 * dt); g.visible = opac > 0.02; B.material.opacity = opac; ponto.visible = naAba;
      if (!g.visible) { hit = null; foco = ''; tFoco = 0; return; }
      if (voltou) { voltou = false; desenha(0); travado = '*'; }                // os botões acabaram de voltar: redesenha já, para saber o que está sob o olhar
      hit = aberta && !menuAberto ? bate(B, LARG, ALT) : null; if (hit) ponto.visible = true;
      const px = hit && hit.x * L, py = hit && hit.y * A, a = hit ? alvos.find((q) => px >= q.a && px <= q.a + q.l && py >= q.b && py <= q.b + q.h) : null, id = a ? a.id : '';
      if (travado === '*' && alvos.length) travado = id;                                        // acabou de abrir
      if (id !== foco) { solta(); foco = id; tFoco = 0; if (travado !== id) travado = ''; }   // tirou a mira: solta o que estava apertado
      const conta = !!a && id !== travado && a.o.hab !== false && !soClique;
      if (conta) { tFoco += dt; if (tFoco >= T_OLHAR) { if (a.o.rep) tFoco = T_OLHAR * 0.35; else { tFoco = 0; travado = id; } toca(a, false); } }
      if (seg && !seg.indo && performance.now() - seg.tRen > T_RENOVA) { const s = seg; s.tRen = performance.now(); s.indo = true; envia(s.id, 's', s.k).then((certo) => { s.indo = false; if (!certo && seg === s) seg = null; }); }
      desenha(conta ? tFoco / T_OLHAR : 0);
    },
    // ---- para os testes e para as fotos: onde fica cada botão (posição no mundo) e o que a mesa está mostrando
    centro(id) { const a = alvos.find((q) => q.id === id); B.updateWorldMatrix(true, false); return a ? B.localToWorld(new THREE.Vector3(((a.a + a.l / 2) / L - 0.5) * LARG, (0.5 - (a.b + a.h / 2) / A) * ALT, 0)) : null; },
    centroAba() { aba.updateWorldMatrix(true, false); return aba.localToWorld(new THREE.Vector3(0, 0, 0)); },
    lista: () => alvos.map((a) => a.id),
    estado: () => ({ pag, foco, aberta, aba: abaOn > 0.5, seg: seg && seg.id, rede, aviso: aviso(), M }),
  };
}
