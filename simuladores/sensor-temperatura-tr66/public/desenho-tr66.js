// ============================================================================
//  desenho-tr66.js — Desenho em ESCALA do Omnigrad S TR66 montado na tubulação
// ----------------------------------------------------------------------------
//  1 unidade do SVG = 1 mm. O desenho segue as figuras do datasheet TI284T:
//    - cabeçote TA30H (pág. 9): 125 x 89,5 mm, prensa-cabo a 20,5 mm da base,
//      tampa cinza RAL 7035 e corpo azul RAL 5012;
//    - pescoço N ou NUN (pág. 14);
//    - poço de barra usinada com flange e cotas N, T, U, A, IL (pág. 10);
//    - instalação com a regra U > D/2 + h (pág. 13, exemplo A).
//  Metade esquerda = vista externa. Metade direita = corte (mostra o furo Df
//  e o inserto Ø 6 mm com o Pt100 na ponta).
//
//  y = 0 é a linha de referência do cabeçote (base do inserto). O pescoço
//  começa 41 mm abaixo dela: por isso IL = U + T + N + 41.
// ============================================================================

/* Cor em função da temperatura (20 °C azul ... 400 °C vermelho) */
function corTemp(t) {
  const pts = [[20, [59, 130, 196]], [120, [86, 180, 190]], [200, [232, 190, 80]], [300, [240, 128, 60]], [400, [226, 61, 46]]];
  if (t <= pts[0][0]) return `rgb(${pts[0][1]})`;
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const k = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      const c = pts[i - 1][1].map((a, j) => Math.round(a + k * (pts[i][1][j] - a)));
      return `rgb(${c})`;
    }
  }
  return `rgb(${pts[pts.length - 1][1]})`;
}

/* Mistura a cor com o papel do desenho (k = 0 papel ... 1 cor pura) */
function corClara(cor, k) {
  const c = cor.match(/\d+/g).map(Number), papel = [244, 241, 234];
  return `rgb(${c.map((v, i) => Math.round(papel[i] + k * (v - papel[i])))})`;
}

function desenharTR66(alvo, e) {
  const g = e.geo, tr = e.tr, cfg = e.cfg, fl = g.flange;
  const n1 = (v, d = 0) => v.toFixed(d).replace('.', ',');

  // ---- coordenadas principais (mm) ----
  const yPesc = 41;                 // topo do pescoço
  const yL = yPesc + g.N;           // topo do poço (início de T)
  const yF = yL + g.T;              // face de vedação do flange (início de U)
  const yP = yF + g.U;              // ponta do poço
  const yTubo = yF + g.bocalH;      // parede interna superior da tubulação
  const R = g.tuboD / 2, parede = 8;
  const yC = yTubo + R;             // linha de centro da tubulação
  const yFim = Math.max(yC + R + parede, yP) + 34;
  const bocalDi = fl.d < 80 ? 41 : 52.5, bocalDe = fl.d < 80 ? 48.3 : 60.3;
  const regraOk = g.U > R + g.bocalH;

  const corFluido = corClara(corTemp(tr.tFluido), 0.62);
  const corElem = tr.rSensor == null ? '#777' : corTemp(tr.tElemento);
  const s = [];
  const p = (x) => s.push(x);

  p(`<svg viewBox="-152 -62 304 ${yFim + 62}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Desenho em escala do TR66">`);
  p(`<defs>
    <linearGradient id="gAco" x1="0" x2="1"><stop offset="0" stop-color="#77828a"/><stop offset=".3" stop-color="#d9dfe3"/><stop offset=".5" stop-color="#f6f8f9"/><stop offset=".78" stop-color="#aeb7bd"/><stop offset="1" stop-color="#69747b"/></linearGradient>
    <linearGradient id="gCapa" x1="0" x2="1"><stop offset="0" stop-color="#9da29e"/><stop offset=".3" stop-color="#d6d9d5"/><stop offset=".55" stop-color="#e6e8e4"/><stop offset="1" stop-color="#8f9490"/></linearGradient>
    <linearGradient id="gAzul" x1="0" x2="1"><stop offset="0" stop-color="#2c6592"/><stop offset=".4" stop-color="#4a90c4"/><stop offset="1" stop-color="#27587f"/></linearGradient>
    <pattern id="hach" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#cfd5d9"/><line x1="0" y1="0" x2="0" y2="4" stroke="#56616a" stroke-width=".9"/></pattern>
    <pattern id="hach2" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="4" height="4" fill="#bfc6cb"/><line x1="0" y1="0" x2="0" y2="4" stroke="#4a545c" stroke-width=".9"/></pattern>
    <marker id="seta" viewBox="0 0 8 8" refX="7.2" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L8 4 L0 7 Z" fill="#20262b"/></marker>
    <clipPath id="metadeDir"><rect x="0" y="${yL - 1}" width="160" height="${yP - yL + 4}"/></clipPath>
    <clipPath id="clipDet"><circle cx="103" cy="78" r="43"/></clipPath>
  </defs>`);

  // =================== TUBULAÇÃO EM CORTE (pág. 13, A) ===================
  const yCF = yF + 2;                            // junta de 2 mm
  const yCFb = yCF + fl.f + fl.b;                // base do contraflange
  // parede do bocal (entre o contraflange e o tubo) e parede do tubo
  p(`<rect x="${-bocalDe / 2}" y="${yCFb - 1}" width="${bocalDe}" height="${yTubo - yCFb + 8}" fill="url(#hach2)" stroke="#20262b" stroke-width=".6"/>`);
  p(`<circle cx="0" cy="${yC}" r="${R + parede}" fill="url(#hach2)" stroke="#20262b" stroke-width=".8"/>`);
  // fluido: dentro do tubo e dentro do bocal
  p(`<circle cx="0" cy="${yC}" r="${R}" fill="${corFluido}" stroke="#20262b" stroke-width=".6"/>`);
  p(`<rect x="${-bocalDi / 2}" y="${yCF}" width="${bocalDi}" height="${yTubo - yCF + 4}" fill="${corFluido}"/>`);
  p(`<line x1="${-bocalDi / 2}" y1="${yCF}" x2="${-bocalDi / 2}" y2="${yTubo + 3}" stroke="#20262b" stroke-width=".5"/><line x1="${bocalDi / 2}" y1="${yCF}" x2="${bocalDi / 2}" y2="${yTubo + 3}" stroke="#20262b" stroke-width=".5"/>`);
  // contraflange + junta
  for (const sx of [-1, 1]) {
    p(`<rect x="${sx > 0 ? bocalDi / 2 : -fl.D / 2}" y="${yCF + fl.f}" width="${fl.D / 2 - bocalDi / 2}" height="${fl.b}" fill="url(#hach2)" stroke="#20262b" stroke-width=".6"/>`);
    p(`<rect x="${sx > 0 ? bocalDi / 2 : -fl.d / 2}" y="${yCF}" width="${fl.d / 2 - bocalDi / 2}" height="${fl.f}" fill="#8b949a"/>`);
    p(`<rect x="${sx > 0 ? g.Q1 / 2 + 1 : -fl.d / 2}" y="${yF}" width="${fl.d / 2 - g.Q1 / 2 - 1}" height="2" fill="#3a3f43"/>`);
  }
  // linha de centro da tubulação
  p(`<line x1="${-R - 22}" y1="${yC}" x2="${R + 22}" y2="${yC}" stroke="#20262b" stroke-width=".5" stroke-dasharray="9 2 2 2"/>`);

  // =================== POÇO TERMOMÉTRICO ===================
  const yFt = yF - fl.f - fl.b;                  // topo do flange
  // vista externa (as duas metades) ...
  const pts = [];
  [[g.D1 / 2 - 2, yL], [g.D1 / 2, yL + 2], [g.D1 / 2, yFt], [fl.D / 2, yFt], [fl.D / 2, yF - fl.f], [fl.d / 2, yF - fl.f], [fl.d / 2, yF], [g.Q1 / 2, yF], [g.Q2 / 2, yP - 2], [g.Q2 / 2 - 2, yP]].forEach((q) => pts.push(q));
  const poli = pts.map((q) => `${-q[0]},${q[1]}`).concat(pts.slice().reverse().map((q) => `${q[0]},${q[1]}`)).join(' ');
  const aco = 'fill="url(#gAco)" stroke="#20262b" stroke-width=".7"';
  p(`<polygon points="${-g.Q1 / 2},${yF} ${g.Q1 / 2},${yF} ${g.Q2 / 2},${yP - 2} ${g.Q2 / 2 - 2},${yP} ${-g.Q2 / 2 + 2},${yP} ${-g.Q2 / 2},${yP - 2}" ${aco}/>`);   // haste cônica (U)
  p(`<rect x="${-fl.d / 2}" y="${yF - fl.f}" width="${fl.d}" height="${fl.f}" ${aco}/>`);                                                   // ressalto (RF)
  p(`<rect x="${-fl.D / 2}" y="${yFt}" width="${fl.D}" height="${fl.b}" ${aco}/>`);                                                         // flange
  p(`<polygon points="${-g.D1 / 2 + 2},${yL} ${g.D1 / 2 - 2},${yL} ${g.D1 / 2},${yL + 2} ${g.D1 / 2},${yFt} ${-g.D1 / 2},${yFt} ${-g.D1 / 2},${yL + 2}" ${aco}/>`); // extensão (T)
  p(`<path d="M ${-g.D1 / 2} ${yFt} l -5 0 l 5 -5 Z" fill="#59636a" stroke="#20262b" stroke-width=".4"/>`);                                 // cordão de solda
  // prisioneiros do flange (vista externa, lado esquerdo) e furo (corte, lado direito)
  const xb = fl.K / 2, db = fl.L - 3;
  p(`<rect x="${-xb - db / 2}" y="${yFt - 14}" width="${db}" height="${yCFb - yFt + 28}" fill="#5b646b" stroke="#20262b" stroke-width=".5"/>`);
  p(`<rect x="${-xb - db * 0.85}" y="${yFt - 11}" width="${db * 1.7}" height="11" fill="url(#gAco)" stroke="#20262b" stroke-width=".5"/><rect x="${-xb - db * 0.85}" y="${yCFb}" width="${db * 1.7}" height="11" fill="url(#gAco)" stroke="#20262b" stroke-width=".5"/>`);
  // ... e o corte por cima da metade direita
  p(`<g clip-path="url(#metadeDir)">
      <polygon points="${poli}" fill="url(#hach)" stroke="#20262b" stroke-width=".7"/>
      <rect x="${xb - fl.L / 2}" y="${yFt}" width="${fl.L}" height="${fl.b}" fill="#f4f1ea" stroke="#20262b" stroke-width=".4"/>
      <rect x="0" y="${yL - 1}" width="${g.Df / 2}" height="${yP - 6 - yL + 1}" fill="#f8f6f0"/>
      <rect x="0" y="${yL - 1}" width="3" height="${yP - 6 - yL + 1 - (e.falhas.inserto ? 3 : 0)}" fill="#8e989e"/>
      <rect x="0" y="${yP - 6 - (e.sensorTipo === 'TF' ? 10 : 28) - (e.falhas.inserto ? 3 : 0)}" width="3" height="${e.sensorTipo === 'TF' ? 10 : 28}" fill="${corElem}"/>
    </g>`);
  p(`<line x1="0" y1="${yL}" x2="0" y2="${yP}" stroke="#20262b" stroke-width=".4"/>`);

  // =================== PESCOÇO (N ou NUN) ===================
  const tubo = (y1, y2, w) => `<rect x="${-w / 2}" y="${y1}" width="${w}" height="${y2 - y1}" fill="url(#gAco)" stroke="#20262b" stroke-width=".6"/>`;
  const sext = (y1, h, w) => `<rect x="${-w / 2}" y="${y1}" width="${w}" height="${h}" rx="1.2" fill="url(#gAco)" stroke="#20262b" stroke-width=".7"/><line x1="${-w / 4}" y1="${y1}" x2="${-w / 4}" y2="${y1 + h}" stroke="#20262b" stroke-width=".35"/><line x1="${w / 4}" y1="${y1}" x2="${w / 4}" y2="${y1 + h}" stroke="#20262b" stroke-width=".35"/>`;
  const rosca = (y1, y2, w) => { let r = tubo(y1, y2, w); for (let y = y1 + 1.6; y < y2; y += 1.8) r += `<line x1="${-w / 2}" y1="${y}" x2="${w / 2}" y2="${y - 0.9}" stroke="#20262b" stroke-width=".3"/>`; return r; };
  if (g.tipoPescoco === 'NUN') {
    const ym = yPesc + g.N / 2;
    p(rosca(yPesc, yPesc + 10, 21.3)); p(sext(yPesc + 10, 12, 30)); p(tubo(yPesc + 22, ym - 24, 21.3));
    p(sext(ym - 24, 13, 32)); p(sext(ym - 11, 22, 42)); p(sext(ym + 11, 13, 32));       // união
    p(tubo(ym + 24, yL - 22, 21.3)); p(sext(yL - 22, 12, 30)); p(rosca(yL - 10, yL, 21.3));
  } else {
    p(rosca(yPesc, yPesc + 10, 21.3)); p(sext(yPesc + 10, 14, 30)); p(tubo(yPesc + 24, yL - 10, 21.3)); p(rosca(yL - 10, yL, 21.3));
  }

  // =================== CABEÇOTE TA30H (pág. 9) ===================
  // cabo de sinal 4...20 mA saindo do prensa-cabo
  p(`<path d="M -78 20.5 C -100 20.5 -108 30 -112 52" fill="none" stroke="#2a2f33" stroke-width="5" stroke-linecap="round"/>`);
  // prensa-cabo (eixo a 20,5 mm da base do cabeçote)
  p(`<rect x="-78" y="15.5" width="8" height="10" rx="2" fill="#3c4247" stroke="#20262b" stroke-width=".5"/><rect x="-71" y="13" width="10" height="15" fill="url(#gAco)" stroke="#20262b" stroke-width=".5"/><rect x="-62" y="11" width="13" height="19" rx="1" fill="url(#gAco)" stroke="#20262b" stroke-width=".6"/>`);
  // corpo azul RAL 5012
  p(`<path d="M -48 5 L 47 5 L 47 13 C 46 29 31 40 14 41 L -48 41 Z" fill="url(#gAzul)" stroke="#20262b" stroke-width=".8"/>`);
  // plaqueta de identificação
  p(`<rect x="-40" y="11" width="36" height="22" rx="1" fill="#e8ebed" stroke="#20262b" stroke-width=".4"/><text x="-22" y="19" font-size="5.2" text-anchor="middle" font-weight="700" fill="#20262b">Omnigrad S</text><text x="-22" y="25" font-size="5" text-anchor="middle" fill="#20262b">TR66 · Ex d</text><text x="-22" y="30.6" font-size="4.6" text-anchor="middle" fill="#20262b">${cfg.tag}</text>`);
  // anel de vedação + trava da tampa
  p(`<rect x="-47" y="-1" width="94" height="6.5" rx="1.5" fill="#23272a"/>`);
  p(`<path d="M -45 -4 C -66 -8 -66 13 -48 10" fill="none" stroke="#111" stroke-width="1.3"/>`);
  // tampa cinza RAL 7035, rosqueada e estriada
  p(`<rect x="-44" y="-9" width="88" height="9" rx="2" fill="url(#gCapa)" stroke="#20262b" stroke-width=".7"/>`);
  p(`<rect x="-39" y="-41" width="78" height="32" fill="url(#gCapa)" stroke="#20262b" stroke-width=".7"/>`);
  for (let x = -36; x <= 36; x += 4) p(`<line x1="${x}" y1="-40" x2="${x}" y2="-10" stroke="#6f7571" stroke-width=".9" opacity="${0.35 + 0.4 * Math.abs(x) / 36}"/>`);
  p(`<path d="M -39 -41 L -33 -46.5 Q 0 -50.5 33 -46.5 L 39 -41 Z" fill="url(#gCapa)" stroke="#20262b" stroke-width=".7"/>`);
  // linha de referência do inserto (y = 0) e eixo
  p(`<line x1="-70" y1="0" x2="72" y2="0" stroke="#20262b" stroke-width=".4" stroke-dasharray="1.5 1.5"/>`);
  p(`<line x1="0" y1="-56" x2="0" y2="${yPesc}" stroke="#20262b" stroke-width=".35" stroke-dasharray="9 2 2 2"/>`);

  // =================== COTAS (como na pág. 10) ===================
  const cotaV = (x, y1, y2, txt, xr) => {
    let r = `<line x1="${xr}" y1="${y1}" x2="${x - 3 * Math.sign(x)}" y2="${y1}" stroke="#20262b" stroke-width=".3"/><line x1="${xr}" y1="${y2}" x2="${x - 3 * Math.sign(x)}" y2="${y2}" stroke="#20262b" stroke-width=".3"/>`;
    r += `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#20262b" stroke-width=".45" marker-start="url(#seta)" marker-end="url(#seta)"/>`;
    const ym = (y1 + y2) / 2;
    r += `<text transform="translate(${x - 2.5} ${ym}) rotate(-90)" font-size="7.6" text-anchor="middle" fill="#20262b" paint-order="stroke" stroke="#f4f1ea" stroke-width="2.2">${txt}</text>`;
    return r;
  };
  p(cotaV(-98, yPesc, yL, `N = ${g.N}`, -12));
  p(cotaV(-98, yL, yF, `T = ${g.T}`, -g.D1 / 2));
  p(cotaV(-98, yF, yP, `U = ${g.U}`, -g.Q2 / 2));
  p(cotaV(-117, yL, yP, `A = ${g.A}`, -100));
  p(cotaV(-136, 0, yP, `IL = ${g.IL}`, -119));
  p(cotaV(62, 0, yPesc, `41`, 48));
  p(cotaV(118, yF, yTubo, `h = ${g.bocalH}`, fl.D / 2));
  // Ø D1 e Ø D
  p(`<line x1="${-g.D1 / 2}" y1="${yL + g.T * 0.3}" x2="-54" y2="${yL + g.T * 0.3 - 8}" stroke="#20262b" stroke-width=".35"/><text x="-56" y="${yL + g.T * 0.3 - 6}" font-size="7.4" text-anchor="end" fill="#20262b" paint-order="stroke" stroke="#f4f1ea" stroke-width="2">Ø D1 ${g.D1}</text>`);
  p(`<text x="0" y="${yC + R - 9}" font-size="7.6" text-anchor="middle" fill="#20262b" paint-order="stroke" stroke="#f4f1ea" stroke-width="2" stroke-opacity=".7">Ø D ${g.tuboD}</text>`);
  // regra de instalação
  p(`<text x="0" y="${yFim - 16}" font-size="8" text-anchor="middle" font-weight="700" fill="${regraOk ? '#1d6b3c' : '#b3261e'}">U ${regraOk ? '&gt;' : '≤'} D/2 + h = ${n1(R + g.bocalH)} mm ${regraOk ? '✓' : '✗ imersão curta'}</text>`);
  p(`<text x="0" y="${yFim - 6}" font-size="6.6" text-anchor="middle" fill="#3b444b">IL = U + T + N + 41 = ${g.IL} mm · cotas em mm · escala 1:1</text>`);

  // =================== LEITURAS VIVAS ===================
  const quente = tr.tCabecote > 85;
  p(`<g font-size="7.4"><circle cx="58" cy="-40" r="3" fill="${quente ? '#d93025' : '#2e9e5b'}"/><text x="64" y="-37.4" fill="#20262b">cabeçote</text><text x="64" y="-28.6" font-weight="700" fill="${quente ? '#b3261e' : '#20262b'}">${n1(tr.tCabecote, 0)} °C</text><text x="64" y="-20.6" font-size="6" fill="#59636b">limite 85 °C</text></g>`);
  p(`<text x="${-R + 6}" y="${yC + 14}" font-size="7.4" fill="#20262b" font-weight="700">${n1(tr.tFluido, 1)} °C</text><text x="${-R + 6}" y="${yC + 22}" font-size="6" fill="#20262b">${n1(e.proc.velocidade, 2)} m/s</text>`);

  // =================== DETALHE A — ponta do poço, 3:1 ===================
  p(`<circle cx="0" cy="${yP - 12}" r="16" fill="none" stroke="#20262b" stroke-width=".5" stroke-dasharray="3 2"/><text x="19" y="${yP - 14}" font-size="7.6" font-weight="700" fill="#20262b" paint-order="stroke" stroke="#f4f1ea" stroke-width="2">A</text>`);
  const k = 3, cx = 103, yb = 78 + 30;        // fundo externo da ponta, no detalhe
  const w2 = (g.Q2 * k) / 2, wf = (g.Df * k) / 2, wi = (6 * k) / 2, fundo = 6 * k, folga = e.falhas.inserto ? 2.5 * k : 0;
  p(`<circle cx="103" cy="78" r="43" fill="#f4f1ea" stroke="#20262b" stroke-width=".8"/>`);
  p(`<g clip-path="url(#clipDet)">
      <rect x="55" y="30" width="100" height="100" fill="${corFluido}"/>
      <path d="M ${cx - w2 - 3} 30 L ${cx - w2} ${yb - 6} L ${cx - w2 + 6} ${yb} L ${cx + w2 - 6} ${yb} L ${cx + w2} ${yb - 6} L ${cx + w2 + 3} 30 Z" fill="url(#hach)" stroke="#20262b" stroke-width=".8"/>
      <rect x="${cx - wf}" y="30" width="${2 * wf}" height="${yb - fundo - 30}" fill="#f8f6f0" stroke="#20262b" stroke-width=".5"/>
      <rect x="${cx - wi}" y="30" width="${2 * wi}" height="${yb - fundo - 30 - folga}" rx="2" fill="#aab3b9" stroke="#20262b" stroke-width=".6"/>
      <rect x="${cx - wi + 2}" y="30" width="${2 * wi - 4}" height="${yb - fundo - 33 - folga}" rx="1" fill="#f1efe9"/>`);
  const ye = yb - fundo - 5 - folga;           // base do elemento sensor
  if (e.sensorTipo === 'TF') {
    // filme fino: pastilha cerâmica pequena
    p(`<rect x="${cx - 3.5}" y="${ye - 14}" width="7" height="12" fill="${corElem}" stroke="#20262b" stroke-width=".5"/><line x1="${cx - 1.5}" y1="${ye - 14}" x2="${cx - 1.5}" y2="30" stroke="#b3261e" stroke-width=".7"/><line x1="${cx + 1.5}" y1="${ye - 14}" x2="${cx + 1.5}" y2="30" stroke="#888" stroke-width=".7"/>`);
  } else {
    // fio enrolado (WW): bobina dupla em suporte cerâmico
    let z = `M ${cx - 4} ${ye - 2}`;
    for (let i = 0; i < 16; i++) z += ` L ${cx + (i % 2 ? -4 : 4)} ${ye - 4 - i * 2.3}`;
    p(`<rect x="${cx - 5.5}" y="${ye - 42}" width="11" height="42" rx="1.5" fill="#fff" stroke="#20262b" stroke-width=".4"/><path d="${z}" fill="none" stroke="${corElem}" stroke-width="1.5"/><line x1="${cx - 2}" y1="${ye - 42}" x2="${cx - 2}" y2="30" stroke="#b3261e" stroke-width=".7"/><line x1="${cx + 2}" y1="${ye - 42}" x2="${cx + 2}" y2="30" stroke="#888" stroke-width=".7"/>`);
  }
  if (tr.rSensor == null) p(`<path d="M ${cx - 7} ${ye - 26} L ${cx + 7} ${ye - 16} M ${cx + 7} ${ye - 26} L ${cx - 7} ${ye - 16}" stroke="#b3261e" stroke-width="2"/>`);
  p(`</g>`);
  p(`<text x="103" y="29" font-size="7.4" text-anchor="middle" font-weight="700" fill="#20262b">Detalhe A · 3:1</text>`);
  p(`<text x="103" y="130" font-size="6.4" text-anchor="middle" fill="#20262b">Ø Q2 ${g.Q2} · Ø Df ${g.Df} · inserto Ø 6</text>`);
  p(`<text x="103" y="139" font-size="7.2" text-anchor="middle" font-weight="700" fill="#20262b">Pt100 ${e.sensorTipo}: ${tr.rSensor == null ? 'aberto' : n1(tr.tElemento, 1) + ' °C'}</text>`);
  if (e.falhas.inserto) p(`<text x="${cx}" y="${yb - fundo + 5}" font-size="5.6" text-anchor="middle" fill="#b3261e" font-weight="700">folga</text>`);

  p(`</svg>`);
  alvo.innerHTML = s.join('');
}
