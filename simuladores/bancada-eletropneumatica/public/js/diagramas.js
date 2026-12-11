// Diagramas da bancada, desenhados em SVG com a simbologia da ISO 1219 (pneumática) e da IEC 60617 (elétrica), a mesma
// do FluidSIM. Os dois diagramas são "vivos": as linhas pressurizadas ficam azul-escuras, as válvulas trocam de posição,
// os êmbolos andam, os contatos fecham, as bobinas e lâmpadas acendem. Ligar: clique num ponto e depois no outro.
// Clique numa linha para tirar. Arraste o fundo para mover e use a roda do mouse para aproximar.

const NS = 'http://www.w3.org/2000/svg';
const cria = (tag, attrs = {}, pai) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (pai) pai.appendChild(e); return e; };
const fmt = (v, c = 1) => Number(v).toFixed(c).replace('.', ',');

// =================================================================== símbolos pneumáticos
// Cada símbolo devolve { svg, vias: { via: [x, y, dx, dy] } } em coordenadas relativas ao centro do componente.
const seta = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), l = 7, w = 0.42; return `<path d="M${x1} ${y1}L${x2} ${y2}"/><path class="cheio" d="M${x2} ${y2}L${x2 - l * Math.cos(a - w)} ${y2 - l * Math.sin(a - w)}L${x2 - l * Math.cos(a + w)} ${y2 - l * Math.sin(a + w)}Z"/>`; };
const bloq = (x, y, cima) => `<path d="M${x} ${y}V${y + (cima ? 9 : -9)}M${x - 5} ${y + (cima ? 9 : -9)}H${x + 5}"/>`;
const mola = (x, y) => `<path d="M${x} ${y}l5 -8l6 16l6 -16l6 16l5 -8"/>`;
const solen = (x, y, id, lado) => `<g class="sol" data-sol="${id}"><rect x="${x}" y="${y - 10}" width="22" height="20"/><path d="M${x + (lado < 0 ? 0 : 22)} ${y + 10}L${x + (lado < 0 ? 22 : 0)} ${y - 10}"/></g><text class="nome" x="${x + 11}" y="${y + 26}">${id}</text>`;
const manual = (x, y, comp, lado, sent) => `<g class="manual" data-acao="manual" data-id="${comp}" data-lado="${lado}"><title>Acionamento manual auxiliar: segure</title><rect class="alvo" x="${x - 4}" y="${y - 20}" width="20" height="14"/><path d="M${x + 6} ${y - 10}V${y - 16}M${x} ${y - 16}H${x + 12}"/></g>`;

const SIMB = {
  v52(c) {
    const duplo = c.tipo !== 'v52_sol', pil = c.tipo === 'v52_pil', T = -25, B = 25;
    const dir = `<rect x="0" y="-25" width="50" height="50"/>${seta(25, B, 38, T)}${seta(12, T, 8, B)}${bloq(42, B, false)}`;
    const esq = `<rect x="-50" y="-25" width="50" height="50"/>${seta(-25, B, -38, T)}${seta(-12, T, -8, B)}${bloq(-42, B, false)}`;
    let at = '';
    if (pil) at = `<path class="piloto" d="M-50 0h-16"/><path class="cheio" d="M-50 0l-8 -5v10Z"/><path class="piloto" d="M50 0h16"/><path class="cheio" d="M50 0l8 -5v10Z"/><text class="num" x="-62" y="-6">14</text><text class="num" x="62" y="-6">12</text>`;
    else at = solen(-72, 0, c.sol14, -1) + manual(-72, 0, c.id, '14') + (duplo ? solen(50, 0, c.sol12, 1) + manual(56, 0, c.id, '12') : mola(50, 0));
    const svg = `<g class="movel">${esq}${dir}${at}</g><path d="M12 -25V-37M38 -25V-37M8 25V37M25 25V37M42 25V37"/><text class="num" x="5" y="-29">4</text><text class="num" x="45" y="-29">2</text><text class="num" x="1" y="35">5</text><text class="num" x="18" y="35">1</text><text class="num" x="49" y="35">3</text>
      <path class="escape" data-esc="5" d="M8 37l-5 8h10Z"/><path class="escape" data-esc="3" d="M42 37l-5 8h10Z"/>`;
    const vias = { 4: [12, -37, 0, -1], 2: [38, -37, 0, -1], 1: [25, 37, 0, 1], 5: [8, 37, 0, 1], 3: [42, 37, 0, 1] };          // 3 e 5: escapes. Sem tubo, saem para a atmosfera; com tubo, vão para um silenciador
    if (pil) { vias[14] = [-66, 0, -1, 0]; vias[12] = [66, 0, 1, 0]; }
    return { svg, vias, curso: 50, w: [-80, 80], h: [-40, 50] };
  },
  v32(c) {
    const botao = c.tipo === 'v32_botao', B = 25, T = -25;
    const dir = `<rect x="0" y="-25" width="40" height="50"/>${seta(20, T, 30, B)}${bloq(10, B, false)}`;
    const esq = `<rect x="-40" y="-25" width="40" height="50"/>${seta(-30, B, -20, T)}${bloq(-10, B, false)}`;
    const at = (botao ? `<g data-acao="botao" data-id="${c.id}" class="botao-pn"><title>Segure para acionar</title><rect class="alvo" x="-66" y="-14" width="26" height="28"/><path d="M-40 0h-14M-54 -9v18"/><path d="M-54 -9a10 10 0 0 0 0 18"/></g>` : solen(-62, 0, c.sol14, -1) + manual(-62, 0, c.id, '14')) + mola(40, 0);
    const svg = `<g class="movel">${esq}${dir}${at}</g><path d="M20 -25V-37M10 25V37M30 25V37"/><text class="num" x="27" y="-29">2</text><text class="num" x="3" y="35">1</text><text class="num" x="37" y="35">3</text><path class="escape" data-esc="3" d="M30 37l-5 8h10Z"/>`;
    return { svg, vias: { 2: [20, -37, 0, -1], 1: [10, 37, 0, 1], 3: [30, 37, 0, 1] }, curso: 40, w: [-70, 70], h: [-40, 50] };
  },
  cil(c) {
    const sa = c.tipo === 'cil_sa', W = sa ? 100 : 150, L = sa ? 55 : 110, x0 = -W / 2, sens = c.sensores || [];
    const svg = `<rect x="${x0}" y="-18" width="${W}" height="36"/><g class="movel"><rect class="embolo" x="${x0 + 8}" y="-18" width="10" height="36"/><rect class="haste" x="${x0 + 18}" y="-4" width="${W + 6}" height="8"/></g>${sa ? `<path class="molacil" d=""/>` : ''}
      <path d="M${x0 + 8} 18V30${sa ? '' : `M${-x0 - 8} 18V30`}"/>${sa ? `<path class="escape" d="M${-x0 - 8} 18l-4 7h8Z"/>` : ''}
      <path class="regua" d="M${-x0 + 24} 30h${L}M${-x0 + 24} 26v8M${-x0 + 24 + L} 26v8"/><text class="num" x="${-x0 + 24}" y="46">0</text><text class="num" x="${-x0 + 24 + L}" y="46">${Math.round(c.curso * 1000)}</text>
      ${sens.map((id, i) => `<g class="sensor" data-sensor="${id}"><rect x="${x0 + 3 + i * L}" y="-34" width="20" height="12"/><path d="M${x0 + 13 + i * L} -22v4"/><text class="nome" x="${x0 + 13 + i * L}" y="-40">${id}</text></g>`).join('')}`;
    const vias = { A: [x0 + 8, 30, 0, 1] }; if (!sa) vias.B = [-x0 - 8, 30, 0, 1];
    return { svg, vias, curso: L, w: [x0 - 10, -x0 + L + 34], h: [-52, 50], sa, W, x0 };
  },
  fluxo() {
    const svg = `<rect class="tracejado" x="-26" y="-24" width="52" height="48"/><path d="M0 -36V36"/><path d="M-9 -12a14 14 0 0 0 0 24M9 -12a14 14 0 0 1 0 24" transform="rotate(90)"/><path d="M-14 14L14 -14"/><path class="cheio" d="M14 -14l-8 2l6 6Z"/>
      <path d="M0 -18H16V18H0"/><circle cx="16" cy="4" r="3.2"/><path d="M12 9l4 -5l4 5"/><text class="num" x="-8" y="34">1</text><text class="num" x="-8" y="-28">2</text><text class="valor" x="30" y="4"></text>`;
    return { svg, vias: { 1: [0, 36, 0, 1], 2: [0, -36, 0, -1] }, w: [-30, 60], h: [-40, 40] };
  },
  ou() { return { svg: `<rect x="-26" y="-16" width="52" height="32"/><path d="M-38 0H-14M38 0H14M0 -16V-28"/><path d="M-14 0l8 -7M-14 0l8 7M14 0l-8 -7M14 0l-8 7"/><circle class="bola" cx="-7" cy="0" r="4.5"/><text class="num" x="-34" y="-5">1</text><text class="num" x="34" y="-5">1</text><text class="num" x="7" y="-20">2</text><text class="logico" x="0" y="13">≥1</text>`, vias: { 1: [-38, 0, -1, 0], 11: [38, 0, 1, 0], 2: [0, -28, 0, -1] }, w: [-40, 40], h: [-30, 20] }; },
  e() { return { svg: `<rect x="-26" y="-16" width="52" height="32"/><path d="M-38 0H-26M38 0H26M0 -16V-28M-26 0H-16M26 0H16"/><path d="M-12 -7v14M12 -7v14M-12 0H12"/><text class="num" x="-34" y="-5">1</text><text class="num" x="34" y="-5">1</text><text class="num" x="7" y="-20">2</text><text class="logico" x="0" y="13">&amp;</text>`, vias: { 1: [-38, 0, -1, 0], 11: [38, 0, 1, 0], 2: [0, -28, 0, -1] }, w: [-40, 40], h: [-30, 20] }; },
  escape() { return { svg: `<rect x="-22" y="-18" width="44" height="36"/><path d="M0 18V30M0 -18V-30M22 0H34"/><path d="M0 18V6M0 -18V-6l10 6h12"/><circle class="bola" cx="0" cy="0" r="4.5"/><path class="escape" data-esc="3" d="M34 0l8 -5v10Z"/><text class="num" x="-7" y="28">1</text><text class="num" x="-7" y="-22">2</text><text class="num" x="28" y="-5">3</text>`, vias: { 1: [0, 30, 0, 1], 2: [0, -30, 0, -1], 3: [34, 0, 1, 0] }, w: [-24, 44], h: [-32, 32] }; },
  manometro() { return { svg: `<circle cx="0" cy="0" r="16"/><path class="ponteiro" d="M0 0L-9 -9"/><path d="M0 16V28"/><text class="valor" x="22" y="4"></text>`, vias: { 1: [0, 28, 0, 1] }, w: [-18, 70], h: [-18, 30] }; },
  pressostato() { return { svg: `<rect x="-22" y="-18" width="44" height="36"/><path d="M0 18V30"/><path d="M-14 6h8l10 -8M8 6h6"/><path d="M-4 -12v10" class="piloto"/><text class="num" x="-15" y="-6">p</text><text class="valor" x="28" y="4"></text>`, vias: { 1: [0, 30, 0, 1] }, w: [-24, 80], h: [-20, 32] }; },
  silenciador() { return { svg: `<path d="M0 -22V-10"/><path d="M-10 -10H10V4H-10Z"/><path d="M-6 4V11M0 4V14M6 4V11"/>`, vias: { 1: [0, -22, 0, -1] }, w: [-14, 34], h: [-24, 16] }; },
  t() { return { svg: `<path d="M-18 0H18M0 0V-18"/><circle class="cheio" cx="0" cy="0" r="3.5"/>`, vias: { a: [-18, 0, -1, 0], b: [18, 0, 1, 0], c: [0, -18, 0, -1] }, w: [-20, 20], h: [-20, 8] }; },
  distribuidor(c) { const ex = !!(c && c.extra), P = ex ? 34 : 120, ini = ex ? -20 : -40, fim = ex ? 7 * P + 20 : 900; let s = `<path class="coletor" d="M${ini} 0H${fim}"/>`, vias = {}; for (let i = 0; i < 8; i++) { const x = i * P; s += `<path d="M${x} 0V-14"/><circle class="cheio" cx="${x}" cy="0" r="3.5"/><text class="num" x="${x + 8}" y="-6">${i + 1}</text>`; vias[i + 1] = [x, -14, 0, -1]; } return { svg: s, vias, w: [ini, fim], h: [-22, 10], semNome: false }; },
  compressor() { return { svg: `<g data-acao="compressor" class="clicavel"><title>Liga ou desliga o compressor</title><circle cx="-60" cy="0" r="15"/><text class="logico" x="-60" y="5">M</text><path d="M-45 -3H-24M-45 3H-24"/><circle cx="0" cy="0" r="24"/><path class="cheio comp-seta" d="M0 -24l-9 14h18Z"/></g><path d="M0 24V40M-8 40H8M-5 44H5"/><path d="M24 0H60"/><rect x="60" y="-16" width="80" height="32" rx="16"/><path d="M140 0H176"/><text class="valor" x="100" y="5" text-anchor="middle"></text><text class="estado" x="0" y="-34"></text>`, vias: {}, w: [-80, 180], h: [-46, 48] }; },
  frl() { return { svg: `<rect class="tracoponto" x="-100" y="-52" width="200" height="96"/><path d="M-124 0H-84M84 0H124"/>
      <g data-acao="registro" class="clicavel reg"><title>Válvula de fechamento: abre ou fecha o ar da bancada</title><g class="movel"><rect x="-84" y="-12" width="22" height="24"/><rect x="-62" y="-12" width="22" height="24"/>${seta(-80, 0, -66, 0)}<path d="M-56 12V2M-60 2H-52M-46 -12V0h6"/></g><path d="M-84 -18h-8v36h8" class="piloto"/></g>
      <path d="M-40 0H-26"/><path d="M-12 -14L2 0L-12 14L-26 0Z"/><path class="tracejado" d="M-12 -14V14"/><path d="M-12 14v8M-16 22h8"/>
      <path d="M2 0H16"/><g data-acao="regulador" class="clicavel"><title>Regulador de pressão: clique para ajustar</title><rect x="16" y="-14" width="28" height="28"/>${seta(20, 0, 40, 0)}${mola(44, -14).replace(/M44 -14/, 'M30 -14').replace(/l5 -8l6 16l6 -16l6 16l5 -8/, 'l-4 -5l8 -5l-8 -5l8 -5l-4 -4')}<path d="M18 -40L42 -22"/><path class="cheio" d="M42 -22l-9 -2l5 -6Z"/></g>
      <circle cx="30" cy="30" r="10"/><path class="ponteiro" d="M30 30l-5 -6"/><path d="M30 14v6"/>
      <path d="M44 0H56"/><path d="M70 -14L84 0L70 14L56 0Z"/><path d="M70 -14v8"/><text class="valor" x="0" y="60" text-anchor="middle"></text>`, vias: {}, w: [-126, 126], h: [-56, 66] }; },
};
const TIPO_SIMB = { v52_sol: 'v52', v52_sol2: 'v52', v52_pil: 'v52', v32_sol: 'v32', v32_botao: 'v32', cil_da: 'cil', cil_sa: 'cil' };
const POS_PN = { '0P': [110, 800], '0Z': [420, 800], '0D': [600, 720], '1A': [335, 150], '2A': [675, 150], '3A': [975, 150], '1V1': [300, 520], '2V1': [640, 520], '3V1': [955, 520], '4V1': [1265, 400],
  '1V2': [312, 340], '1V3': [372, 340], '2V2': [652, 340], '2V3': [712, 340], '0V3': [850, 340], '1S1': [1130, 600], '1S2': [1380, 600], '0V1': [1180, 250], '0V2': [1350, 250], '0P1': [1130, 120], B3: [1350, 120], T1: [110, 330], T2: [110, 430], T3: [110, 530] };

/** Linha (altura no desenho) onde nasce o símbolo de uma unidade a mais, por tipo. O aluno pode arrastar depois. */
const LINHA_PN = { silenciador: 650, cil_da: 150, cil_sa: 150, fluxo: 340, escape: 340, ou: 250, e: 250, v52_sol: 520, v52_sol2: 520, v32_sol: 520, v52_pil: 400, v32_botao: 640, manometro: 60, pressostato: 60, t: 250, distribuidor: 930 };

// =================================================================== símbolos elétricos
const POS_EL = { yMais: 36, yA1: 110, yA2: 190, yC1: 300, yC2: 380, yZero: 440, yClp: 520 };
const XCLP = { 'L+': 165, '3L+': 275, M: 335, '1M': 385, '3M': 435 }; for (let i = 0; i < 8; i++) XCLP[`I${i}`] = 520 + i * 55; for (let i = 0; i < 6; i++) XCLP[`Q${i}`] = 1010 + i * 62;

function criarBase(host, largura, altura, dica) {
  host.innerHTML = `<div class="dg-barra"></div><div class="dg-area"><svg class="dg-svg" viewBox="0 0 ${largura} ${altura}" preserveAspectRatio="xMidYMid meet"></svg><div class="dg-dica">${dica}</div></div>`;
  const svg = host.querySelector('svg'), barra = host.querySelector('.dg-barra'); let vb = [0, 0, largura, altura], arr = null;
  const aplica = () => svg.setAttribute('viewBox', vb.join(' '));
  const pt = (ev) => { const r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height), ox = (r.width - vb[2] / k) / 2, oy = (r.height - vb[3] / k) / 2; return [vb[0] + (ev.clientX - r.left - ox) * k, vb[1] + (ev.clientY - r.top - oy) * k, k]; };
  svg.addEventListener('wheel', (ev) => { ev.preventDefault(); const [x, y] = pt(ev), f = ev.deltaY > 0 ? 1.15 : 1 / 1.15, nw = Math.max(260, Math.min(largura * 1.6, vb[2] * f)), k = nw / vb[2]; vb = [x - (x - vb[0]) * k, y - (y - vb[1]) * k, nw, vb[3] * k]; aplica(); }, { passive: false });
  svg.addEventListener('pointerdown', (ev) => { if (ev.target.closest('[data-ponto],[data-acao],[data-lig],[data-mover],[data-comp],[data-de],.trilho-el')) return; arr = { x: ev.clientX, y: ev.clientY, vb: vb.slice(), k: pt(ev)[2] }; svg.setPointerCapture(ev.pointerId); svg.classList.add('arrastando'); });
  svg.addEventListener('pointermove', (ev) => { if (!arr) return; vb[0] = arr.vb[0] - (ev.clientX - arr.x) * arr.k; vb[1] = arr.vb[1] - (ev.clientY - arr.y) * arr.k; aplica(); });
  const solta = () => { arr = null; svg.classList.remove('arrastando'); }; svg.addEventListener('pointerup', solta); svg.addEventListener('pointercancel', solta);
  const ext = {};
  const base = { svg, barra, pt, enquadrar: () => { vb = [0, 0, largura, altura]; aplica(); },
    /** O desenho cresceu ou encolheu (entrou ou saiu componente): acerta a área total. Se estava enquadrado, continua enquadrado. */
    tamanho(w, h) { const inteiro = vb[0] === 0 && vb[1] === 0 && vb[2] === largura && vb[3] === altura; largura = w; altura = h; if (inteiro) { vb = [0, 0, w, h]; aplica(); } },
    /** Mostra um pedaço da folha: [x, y, largura, altura]. */
    ver(r) { vb = r.slice(); aplica(); },
    /** Aproxima (f < 1) ou afasta (f > 1) em torno do meio do que está na tela. */
    zoom(f) { const nw = Math.max(260, Math.min(largura * 1.6, vb[2] * f)), k = nw / vb[2], cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2; vb = [cx - vb[2] * k / 2, cy - vb[3] * k / 2, nw, vb[3] * k]; aplica(); },
    /**
     * Uma camada da folha: um grupo deslocado onde um dos desenhos (pneumático, elétrico) é montado. Para quem desenha nela,
     * funciona como uma folha própria (svg, barra, pt, tamanho), mas todas dividem o mesmo zoom e o mesmo arrasto de fundo.
     */
    camada(nome, ox, oy) {
      const g = cria('g', { class: `camada ${nome}`, transform: `translate(${ox} ${oy})` }, svg), sub = document.createElement('span'); sub.className = 'dg-sub';
      return { svg: g, raiz: svg, barra: sub, pt: (ev) => { const q = pt(ev); return [q[0] - ox, q[1] - oy, q[2]]; }, enquadrar: base.enquadrar,
        tamanho(w, h) { ext[nome] = [ox, oy, w, h]; let W = 0, H = 0; for (const e of Object.values(ext)) { W = Math.max(W, e[0] + e[2]); H = Math.max(H, e[1] + e[3]); } base.tamanho(W, H); },
        regiao: () => ext[nome] || [ox, oy, 100, 100] };
    } };
  return base;
}
export const NOME_CURTO = { silenciador: 'Silenciador', cil_da: 'Cilindro de dupla ação', cil_sa: 'Cilindro de simples ação', v52_sol: '5/2 simples solenoide', v52_sol2: '5/2 duplo solenoide', v32_sol: '3/2 solenoide', v52_pil: '5/2 duplo piloto', v32_botao: '3/2 de botão', fluxo: 'Reguladora de fluxo', escape: 'Escape rápido', ou: 'OU (alternadora)', e: 'E (simultaneidade)', manometro: 'Manômetro', pressostato: 'Pressostato', t: 'Conexão T', distribuidor: 'Bloco distribuidor', EST: 'Estação de processo',
  botao_v: 'Botão verde', botao_r: 'Botão vermelho', chave1: 'Chave seletora', emerg1: 'Emergência', rele1: 'Relé auxiliar', contator: 'Contator WEG CWB9', KT: 'Relé de tempo', lamp_v: 'Sinaleiro verde', lamp_r: 'Sinaleiro vermelho', lamp_a: 'Sinaleiro amarelo', sirene1: 'Sinal sonoro', CLP: 'CLP S7-1200', BOT: 'Módulo de 4 botoeiras', REL: 'Módulo de 3 relés', SIN: 'Módulo de 4 sinais' };
const ICONE_EL = { botao_v: '<path d="M30 3V12M30 37V28M30 28L21 12M8 20h13M8 13v14"/>', botao_r: '<path d="M30 3V12M30 37V28M30 28L21 12M8 20h13M8 13v14"/>', chave1: '<path d="M30 3V12M30 37V28M30 28L21 12M8 20h13"/><circle cx="8" cy="20" r="4"/>', emerg1: '<path d="M30 3V12M30 37V28M30 28L39 12M30 12h9M8 20h26M8 12a8 8 0 0 0 0 16Z" />',
  rele1: '<rect x="17" y="12" width="26" height="16"/><path d="M30 3V12M30 28V37"/>', contator: '<rect x="4" y="12" width="20" height="16"/><path d="M14 3V12M14 28V37M34 3V12M34 37V28M34 28L28 13M44 3V12M44 37V28M44 28L38 13M54 3V12M54 37V28M54 28L48 13M24 20H52" />', KT: '<rect x="17" y="12" width="26" height="16"/><rect class="cheio" x="17" y="12" width="7" height="16"/><path d="M30 3V12M30 28V37"/>', lamp_v: '<circle cx="30" cy="20" r="11"/><path d="M22 12L38 28M22 28L38 12M30 3V9M30 31V37"/>', lamp_r: '<circle cx="30" cy="20" r="11"/><path d="M22 12L38 28M22 28L38 12M30 3V9M30 31V37"/>', lamp_a: '<circle cx="30" cy="20" r="11"/><path d="M22 12L38 28M22 28L38 12M30 3V9M30 31V37"/>',
  sirene1: '<path d="M20 28V12A10 10 0 0 1 20 28ZM30 3V20M30 37V20" transform="translate(4 0)"/>', CLP: '<rect x="6" y="8" width="48" height="24" rx="2"/><path d="M12 8V3M20 8V3M28 8V3M36 8V3M44 8V3M12 32v5M20 32v5M28 32v5M36 32v5"/>', BOT: '<rect x="4" y="8" width="52" height="24"/><circle cx="14" cy="20" r="5"/><circle cx="26" cy="20" r="5"/><circle cx="38" cy="20" r="5"/><circle cx="50" cy="20" r="4"/>', REL: '<rect x="5" y="12" width="14" height="16"/><rect x="23" y="12" width="14" height="16"/><rect x="41" y="12" width="14" height="16"/>', SIN: '<circle cx="12" cy="20" r="6"/><circle cx="27" cy="20" r="6"/><circle cx="42" cy="20" r="6"/><path d="M52 14v12"/>', EST: '<rect x="20" y="4" width="12" height="30"/><path d="M4 30h16M32 30h24M40 6v18M34 24h12"/>' };
const COR_ICONE = { botao_v: 'verde', lamp_v: 'verde', botao_r: 'vermelho', lamp_r: 'vermelho', emerg1: 'vermelho', lamp_a: 'amarelo' };
export function miniatura(t) {
  if (ICONE_EL[t]) return `<svg class="mini-simb ${COR_ICONE[t] || ''}" viewBox="0 0 60 40">${ICONE_EL[t]}</svg>`;
  const c = { id: '', tipo: t, nome: '', sol14: '', sol12: '', curso: t === 'cil_sa' ? 0.05 : 0.1, sensores: [], extra: true }, def = (SIMB[TIPO_SIMB[t] || t] || (() => null))(c); if (!def) return '';
  return `<svg class="mini-simb" viewBox="${def.w[0] - 6} ${def.h[0] - 6} ${Math.min(def.w[1], 190) - def.w[0] + 12} ${def.h[1] - def.h[0] + 12}">${def.svg.replace(/data-acao="[^"]*"/g, '').replace(/<title>[^<]*<\/title>/g, '')}</svg>`;
}
/**
 * Paleta de símbolos do painel do diagrama. Duas seções, Pneumática e Elétrica, cada uma com as suas gavetas. Pegar um símbolo
 * e arrastar para a folha põe o componente onde for solto (um clique põe no primeiro lugar livre). O arrasto é o mesmo da
 * aba Biblioteca (api.arrastar), e as gavetas abertas ou fechadas valem para as duas.
 */
function paletaDaFolha(B, F, api) {
  const area = B.svg.parentNode, pal = document.createElement('div'); pal.className = 'dg-pal'; area.insertBefore(pal, B.svg); area.classList.add('com-pal');
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } return null; };
  if (mem('ep.pal3') === '0') area.classList.add('pal-fechada'); let lado = mem('ep.pallado') === 'el' ? 'el' : 'pn', ult = null;
  const desenha = (S) => { ult = S; const rol = pal.scrollTop, fech = gavetas.fechadas(), doLado = (g) => g.tipos.some((t) => (F.tipos[t].plano === 'quadro') === (lado === 'el'));
    pal.innerHTML = `<button class="pal-fecha" data-pal-x title="Esconder ou mostrar a paleta de símbolos">Símbolos</button><div class="pal-lados"><button data-lado="pn" class="${lado === 'pn' ? 'sel' : ''}" title="Cilindros, válvulas e acessórios de ar">Pneumática</button><button data-lado="el" class="${lado === 'el' ? 'sel' : ''}" title="Botões, chaves, relés, sinaleiros e CLP">Elétrica</button></div><small class="pal-dica">Arraste o símbolo para a folha.</small>` +
      F.catalogo.filter(doLado).map((g) => { const aberta = !fech.has(g.cat), na = S.montados.filter((i) => g.tipos.includes(F.tipoItem[i])).length;
        return `<button class="pal-cat gaveta ${aberta ? 'aberta' : ''}" data-gav="${g.cat}" title="Abrir ou fechar esta gaveta">${g.cat.replace('Comando elétrico: ', '')}${na ? `<i>${na}</i>` : ''}</button>` + (aberta ? g.tipos.map((t) => { const n = S.montados.filter((i) => F.tipoItem[i] === t).length, cheio = F.tipos[t].unico && n; return `<button class="pal-item" data-pal="${t}" ${cheio ? 'disabled' : ''} title="${F.tipos[t].nome}">${miniatura(t)}<span>${NOME_CURTO[t] || t}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('') : ''); }).join('');
    pal.scrollTop = rol; };
  pal.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-pal]'); if (b && !b.disabled) api.arrastar(ev, b.dataset.pal, b); });
  pal.addEventListener('click', (ev) => { const gv = ev.target.closest('[data-gav]'), ld = ev.target.closest('[data-lado]'); if (gv) return gavetas.trocar(gv.dataset.gav);
    if (ld) { lado = ld.dataset.lado; mem('ep.pallado', lado); pal.scrollTop = 0; if (ult) desenha(ult); return; }
    if (ev.target.closest('[data-pal-x]')) { const abre = area.classList.contains('pal-fechada'); area.classList.toggle('pal-fechada', !abre); mem('ep.pal3', abre ? '1' : '0'); } });
  gavetas.ouvir(() => { if (ult) desenha(ult); });
  return desenha;
}
/** As gavetas das paletas (categorias abertas ou fechadas): valem para a aba Biblioteca e para a paleta do diagrama. */
let gavFech = null;
export const gavetas = {
  fechadas() { if (!gavFech) { try { gavFech = new Set(JSON.parse(localStorage.getItem('ep.gav') || '[]')); } catch (e) { gavFech = new Set(); } } return gavFech; },
  ouvintes: [], ouvir(f) { gavetas.ouvintes.push(f); },
  trocar(cat) { const f = gavetas.fechadas(); if (f.has(cat)) f.delete(cat); else f.add(cat); try { localStorage.setItem('ep.gav', JSON.stringify([...f])); } catch (e) { /* sem armazenamento: vale só enquanto a página estiver aberta */ } for (const o of gavetas.ouvintes) o(); },
};
/** Botões que ficam apertados enquanto o ponteiro segura. */
function segurar(svg, api) {
  svg.addEventListener('pointerdown', (ev) => { const e = ev.target.closest('[data-acao="botao"],[data-acao="manual"]'); if (!e) return; ev.preventDefault(); const c = { cmd: e.dataset.acao, id: e.dataset.id, lado: e.dataset.lado }; api.enviar(Object.assign({ v: true }, c)); e.classList.add('apertado');
    const solta = () => { api.enviar(Object.assign({ v: false }, c)); e.classList.remove('apertado'); window.removeEventListener('pointerup', solta); }; window.addEventListener('pointerup', solta); });
}

// =================================================================== diagrama pneumático
function criarDiagramaPneumatico(B, F, api) {
  const svg = B.svg;
  B.barra.innerHTML = `<select data-a="gab" title="Monta um circuito pronto, com tubos e cabos"><option value="">Montagem pronta (gabarito)…</option>${F.gabaritos.map((g) => `<option value="${g.id}">${g.nome}</option>`).join('')}</select><button class="botao" data-a="branco" title="Tira todos os componentes, pneumáticos e elétricos. Ficam a alimentação de ar e a fonte. Ctrl+Z desfaz.">Folha em branco</button><button class="botao" data-a="limpar">Tirar os tubos</button>`;
  const gLin = cria('g', { class: 'linhas' }, svg), gComp = cria('g', { class: 'comps' }, svg), gVias = cria('g', { class: 'vias' }, svg);
  const comps = {}, vias = {}, FIXOS = new Set(['0P', '0Z', '0D']);
  // tubulação fixa: compressor -> Lubrefil -> distribuidor
  const fixa = cria('path', { class: 'tubo fixo', d: 'M286 800H296M544 800H560V720' }, gLin), fixa0 = cria('path', { class: 'tubo fixo', d: 'M286 800H296' }, gLin);
  const ret = (k, x = k.x, y = k.y) => [x + k.def.w[0] - 8, x + k.def.w[1] + 8, y + k.def.h[0] - 14, y + k.def.h[1] + 8];
  /** Lugar de um símbolo novo: na linha do tipo dele, no primeiro vão livre da esquerda para a direita. */
  function vaga(c, def) {
    const y = LINHA_PN[c.tipo] || 250, bate = (x) => { const a = ret({ def }, x, y); return Object.values(comps).some((k) => { const b = ret(k); return a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]; }); };
    const bate2 = (x, yy) => { const a = ret({ def }, x, yy); return Object.values(comps).some((k) => { const b = ret(k); return a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]; }); };
    for (let x = 120 - def.w[0]; x < 1500 - def.w[1]; x += 20) if (!bate(x)) return [x, y];
    for (const dy of [90, -90, 180, 270, 360]) for (let x = 120 - def.w[0]; x < 1500 - def.w[1]; x += 20) if (y + dy > 60 && y + dy < 700 && !bate2(x, y + dy)) return [x, y + dy];          // linha cheia: procura nas vizinhas, sem invadir a parte elétrica da folha
    return [200, y];
  }
  /** Refaz os símbolos a partir do que está na bancada agora (kit de fábrica montado + unidades a mais). */
  function construir() {
    gComp.innerHTML = ''; gVias.innerHTML = ''; for (const k in comps) delete comps[k]; for (const k in vias) delete vias[k];
    const na = new Set(S.montados), lista = F.pn.filter((c) => { const d = F.donos[c.id]; return !d || na.has(d); });
    lista.sort((a, b) => (POS_PN[b.id] || S.dpos[b.id] ? 1 : 0) - (POS_PN[a.id] || S.dpos[a.id] ? 1 : 0));          // primeiro quem já tem lugar; os novos procuram vão
    for (const c of lista) {
      const def = (SIMB[TIPO_SIMB[c.tipo] || c.tipo] || (() => null))(c); if (!def) continue; const movel = !FIXOS.has(c.id), [x, y] = (movel && S.dpos[c.id]) || POS_PN[c.id] || vaga(c, def), dist = c.tipo === 'distribuidor';
      const g = cria('g', { class: `comp t-${c.tipo}`, transform: `translate(${x} ${y})`, 'data-comp': c.id }, gComp); if (movel) g.dataset.mover = '1';
      g.innerHTML = (dist && !c.extra ? '' : `<rect class="pega" x="${def.w[0]}" y="${def.h[0]}" width="${def.w[1] - def.w[0]}" height="${def.h[1] - def.h[0]}"/>`) + def.svg + (dist ? `<text class="id" x="${def.w[0] + 10}" y="-10" text-anchor="end">${c.id}</text>` : `<text class="id" x="${def.w[0] + 2}" y="${def.h[0] - 4}">${c.id}</text>`) + `<title>${c.nome}${movel ? ' (arraste para mudar de lugar)' : ''}</title>`;
      comps[c.id] = { c, def, g, x, y, movel: g.querySelector('.movel') };
      for (const [v, [vx, vy, dx, dy]] of Object.entries(def.vias)) { const id = `${c.id}:${v}`; vias[id] = { c: c.id, vx, vy, x: x + vx, y: y + vy, dx, dy, e: cria('circle', { class: 'via', cx: x + vx, cy: y + vy, r: 6.5, 'data-ponto': id }, gVias) }; vias[id].e.innerHTML = `<title>${c.id}, via ${v === '11' ? '1' : v}</title>`; }
    }
    let W = 1560, H = 880; for (const k of Object.values(comps)) { const r = ret(k); W = Math.max(W, r[1] + 40); H = Math.max(H, r[3] + 30); } B.tamanho(W, H);
  }
  function caminho(A, B2) {
    const p1 = [A.x + A.dx * 14, A.y + A.dy * 14], p4 = [B2.x + B2.dx * 14, B2.y + B2.dy * 14]; let meio;
    if (A.dy && B2.dy) { let my = (p1[1] + p4[1]) / 2; if (A.dy === B2.dy) my = A.dy < 0 ? Math.min(p1[1], p4[1]) - 12 : Math.max(p1[1], p4[1]) + 12; meio = [[p1[0], my], [p4[0], my]]; }
    else if (A.dx && B2.dx) { let mx = (p1[0] + p4[0]) / 2; if (A.dx === B2.dx) mx = A.dx < 0 ? Math.min(p1[0], p4[0]) - 12 : Math.max(p1[0], p4[0]) + 12; meio = [[mx, p1[1]], [mx, p4[1]]]; }
    else meio = A.dy ? [[p1[0], p4[1]]] : [[p4[0], p1[1]]];
    return 'M' + [[A.x, A.y], p1, ...meio, p4, [B2.x, B2.y]].map((p) => p.map((v) => Math.round(v)).join(' ')).join('L');
  }
  let rev = -1, linhas = [], S = null, pend = null, chave = '';
  function refazer() {
    const ch = S.montados.join() + '|' + S.kitRev + '|' + JSON.stringify(S.dpos); if (ch !== chave) { chave = ch; construir(); }
    linhas.forEach((l) => l.e.remove()); linhas = [];
    for (const [a, b] of S.tubos) { const A = vias[a], B2 = vias[b]; if (!A || !B2) continue; const e = cria('path', { class: 'tubo', d: caminho(A, B2), 'data-lig': `${a}|${b}` }, gLin); e.innerHTML = '<title>Clique para tirar este tubo</title>'; linhas.push({ e, a, b }); }
    const usados = new Set(); S.tubos.forEach(([a, b]) => { usados.add(a.split(':')[0]); usados.add(b.split(':')[0]); });
    for (const id in comps) comps[id].g.classList.toggle('sem-uso', !usados.has(id) && !comps[id].c.fixo && id !== '0D');
    const comTubo = new Set(S.tubos.flat()); for (const id in vias) { const oc = comTubo.has(id), v = vias[id]; v.e.classList.toggle('ocupada', oc); if (v.esc === undefined) { v.esc = comps[v.c].g.querySelector(`[data-esc="${id.split(':')[1]}"]`) || null; v.e.classList.toggle('de-escape', !!v.esc); if (v.esc) v.e.querySelector('title').textContent += ' (escape: livre para a atmosfera, ou leve por tubo a um silenciador)'; } if (v.esc) v.esc.style.display = oc ? 'none' : ''; }
    for (const k in vias) vias[k].e.classList.toggle('pend', k === pend);
  }
  function vivo() {
    const pn = S.pn, com = (p) => p > 0.3;
    const anda = (via) => { const q = pn.cil[via.split(':')[0]]; return !!q && Math.abs(q.v) > 0.01; };
    for (const l of linhas) { l.e.classList.toggle('com', com(pn.vias[l.a] || 0)); l.e.classList.toggle('fluindo', anda(l.a) || anda(l.b)); }
    fixa.classList.toggle('com', com(pn.rede)); fixa0.classList.toggle('com', com(pn.tanque));
    for (const id in comps) { const k = comps[id], c = k.c, g = k.g;
      if (k.def.curso && c.tipo.startsWith('v')) { const s = pn.valv[id] || 0; k.movel.setAttribute('transform', `translate(${s * k.def.curso} 0)`); g.querySelectorAll('.sol').forEach((e) => e.classList.toggle('on', !!S.el.energ[e.dataset.sol])); }
      else if (c.tipo.startsWith('cil')) { if (!pn.cil[id]) continue; const dx = (pn.cil[id].x / c.curso) * k.def.curso; k.movel.setAttribute('transform', `translate(${dx} 0)`); g.querySelectorAll('.sensor').forEach((e) => e.classList.toggle('on', !!(S.el.sens[e.dataset.sensor] && S.el.sens[e.dataset.sensor].ativo)));
        if (k.def.sa) { const xa = k.def.x0 + 18 + dx, xb = -k.def.x0, n = 6, passo = (xb - xa) / n; let d = `M${xa} 0`; for (let i = 0; i < n; i++) d += `l${passo / 2} ${i % 2 ? 12 : -12}l${passo / 2} ${i % 2 ? -12 : 12}`; g.querySelector('.molacil').setAttribute('d', d); } }
      else if (c.tipo === 'fluxo') g.querySelector('.valor').textContent = pn.fluxo[id] + ' %';
      else if (c.tipo === 'manometro') { const p = pn.vias[`${id}:1`] || 0; g.querySelector('.valor').textContent = fmt(p) + ' bar'; g.querySelector('.ponteiro').setAttribute('transform', `rotate(${p * 27})`); }
      else if (c.tipo === 'pressostato') { const q = pn.pressos[id]; if (q) { g.querySelector('.valor').textContent = `≥ ${fmt(q.ajuste)} bar`; g.classList.toggle('on', q.on); } }
      else if (c.tipo === 'compressor') { g.querySelector('.valor').textContent = fmt(pn.tanque) + ' bar'; g.querySelector('.estado').textContent = { parado: 'parado', partindo: 'partindo', carga: 'em carga', alivio: 'em alívio', espera: 'em espera' }[pn.comp.estado]; g.classList.toggle('on', pn.comp.giro > 0.5); }
      else if (c.tipo === 'frl') { g.querySelector('.valor').textContent = `ajuste ${fmt(pn.pReg)} bar · saída ${fmt(pn.rede)} bar`; g.querySelector('.reg .movel').setAttribute('transform', `translate(${pn.registro ? 0 : 22} 0)`); g.querySelector('.ponteiro').setAttribute('transform', `rotate(${pn.rede * 27} 30 30)`); g.classList.toggle('on', pn.registro); }
      else if (c.tipo === 'ou' || c.tipo === 'escape') { const b = g.querySelector('.bola'); if (c.tipo === 'ou') b.setAttribute('cx', (pn.vias[`${id}:1`] || 0) >= (pn.vias[`${id}:11`] || 0) ? 7 : -7); else b.setAttribute('cy', (pn.vias[`${id}:1`] || 0) >= (pn.vias[`${id}:2`] || 0) - 0.03 ? -3 : 5); }
    }
  }
  // arrastar um símbolo: ele, as vias e os tubos dele acompanham; ao soltar, o lugar novo vai para o núcleo
  let arr = null, arrastou = false;
  svg.addEventListener('pointerdown', (ev) => { arrastou = false; const g = ev.target.closest('[data-mover]'); if (!g || ev.target.closest('[data-acao]')) return; const k = comps[g.dataset.comp], [x, y] = B.pt(ev); arr = { k, dx: x - k.x, dy: y - k.y, x0: ev.clientX, y0: ev.clientY, andou: false }; });
  window.addEventListener('pointermove', (ev) => { if (!arr) return; if (!arr.andou && Math.hypot(ev.clientX - arr.x0, ev.clientY - arr.y0) < 5) return; arr.andou = true; const [x, y] = B.pt(ev), k = arr.k; k.x = Math.round((x - arr.dx) / 10) * 10; k.y = Math.round((y - arr.dy) / 10) * 10; k.g.setAttribute('transform', `translate(${k.x} ${k.y})`); k.g.classList.add('movendo');
    for (const id in vias) { const v = vias[id]; if (v.c !== k.c.id) continue; v.x = k.x + v.vx; v.y = k.y + v.vy; v.e.setAttribute('cx', v.x); v.e.setAttribute('cy', v.y); }
    for (const l of linhas) { const [a, b] = l.e.dataset.lig.split('|'); if (vias[a] && vias[b] && (vias[a].c === k.c.id || vias[b].c === k.c.id)) l.e.setAttribute('d', caminho(vias[a], vias[b])); } });
  window.addEventListener('pointerup', () => { if (!arr) return; const a = arr; arr = null; if (!a.andou) return; arrastou = true; a.k.g.classList.remove('movendo'); api.enviar({ cmd: 'dmover', id: a.k.c.id, x: a.k.x, y: a.k.y }); api.marcar(a.k.c.id); });
  svg.addEventListener('click', (ev) => {
    if (arrastou) { arrastou = false; return; }
    const p = ev.target.closest('[data-ponto]'); if (p) return api.ponto(p.dataset.ponto);
    const l = ev.target.closest('[data-lig]'); if (l) { const [a, b] = l.dataset.lig.split('|'); return api.remover({ tipo: 'tubo', a, b }); }
    const ac = ev.target.closest('[data-acao]'); if (ac) { const a = ac.dataset.acao; if (a === 'compressor' || a === 'registro') return api.enviar({ cmd: a }); if (a === 'regulador') return api.ajustar({ cmd: 'regulador' }, ev.clientX, ev.clientY); return; }
    const c = ev.target.closest('[data-comp]'); if (!c) return api.marcar(null); const id = c.dataset.comp, t = comps[id].c.tipo; api.selecionar(id);          // todo símbolo se seleciona (Delete exclui); os ajustáveis também abrem o ajuste
    if (t === 'fluxo') api.ajustar({ cmd: 'fluxo', id }, ev.clientX, ev.clientY); else if (t === 'pressostato') api.ajustar({ cmd: 'pressostato', id }, ev.clientX, ev.clientY);
  });
  segurar(svg, api);
  // passar o ponteiro por um símbolo ou por um tubo realça a peça ou o tubo no 3D
  svg.addEventListener('pointerover', (ev) => { const c = ev.target.closest('[data-comp]'), l = ev.target.closest('[data-lig]'); api.sobre(c ? c.dataset.comp : null); api.sobreLig(l ? l.dataset.lig : null); });
  svg.addEventListener('pointerleave', () => { api.sobre(null); api.sobreLig(null); });
  B.barra.addEventListener('click', (ev) => { const a = ev.target.dataset.a; if (a === 'limpar') api.limpar('tubos'); if (a === 'branco') api.enviar({ cmd: 'guardar', tudo: true }); });
  B.barra.querySelector('[data-a="gab"]').addEventListener('change', (ev) => { const id = ev.target.value; ev.target.value = ''; if (id) api.gabarito(id); });
  return {
    atualizar(novo) { S = novo; if (S.rev !== rev) { rev = S.rev; refazer(); } vivo(); },
    pendente(id) { pend = id; for (const k in vias) vias[k].e.classList.toggle('pend', k === id); svg.classList.toggle('ligando', !!id && !!vias[id]); },
    /** Realce cruzado: acende os símbolos destes componentes (o mesmo item que está realçado no 3D). */
    eco(ids) { for (const id in comps) comps[id].g.classList.toggle('eco', ids.has(id)); },
    /** Centro, na tela, do primeiro símbolo destes componentes que estiver visível (para a linha que liga ao 3D). */
    centroTela(ids) { const a = B.raiz.getBoundingClientRect(); for (const id of ids) { const k = comps[id]; if (!k) continue; const r = (k.g.querySelector('.pega') || k.g).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x > a.left && x < a.right && y > a.top && y < a.bottom) return [x, y]; } return null; },
    /** Um símbolo recém-criado vai para onde o aluno soltou. */
    largar(itemId, x, y) { if (F.pn.some((c) => c.id === itemId)) api.enviar({ cmd: 'dmover', id: itemId, x, y }, true); },
    /** Só para os testes e as figuras: centro de um símbolo na tela. */
    centro(id) { const r = comps[id] && comps[id].g.querySelector('.pega').getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; },
  };
}

// =================================================================== diagrama elétrico
function criarDiagramaEletrico(B, F, api) {
  const Y = POS_EL, svg = B.svg;
  B.barra.innerHTML = `<span class="cores-cabo"></span><button class="botao" data-a="limpar">Tirar os cabos</button><button class="botao" data-a="mm" title="Encoste a ponta vermelha num borne e a preta em outro">Multímetro</button><span class="mm-visor" hidden></span>`;
  const gFix = cria('g', { class: 'fixos' }, svg), gLin = cria('g', { class: 'linhas' }, svg), gComp = cria('g', { class: 'comps el' }, svg), gB = cria('g', { class: 'bornes' }, svg);
  const bornes = {}, vivos = []; let EL = {};
  // cada grupo do desenho (os contatos de um componente, a bobina, um sensor, o CLP) pode ser arrastado: chave -> { els, bs, ret, o }
  const grupos = {}, largadas = {};
  const abre = () => [gComp.children.length, gB.children.length, Object.keys(bornes).length];
  const fecha = (k, ini, ret) => { const els = [...gComp.children].slice(ini[0]).concat([...gB.children].slice(ini[1])); for (const e of els) { e.dataset.g = k; e.dataset.mover = '1'; } grupos[k] = { els, bs: Object.keys(bornes).slice(ini[2]), ret, o: [0, 0] }; };
  function mover(k, o) { const G = grupos[k]; for (const e of G.els) { if (e.dataset.t0 === undefined) e.dataset.t0 = e.getAttribute('transform') || ''; e.setAttribute('transform', `translate(${o[0]} ${o[1]}) ${e.dataset.t0}`); } for (const b of G.bs) { const q = bornes[b]; if (q.x0 === undefined) { q.x0 = q.x; q.y0 = q.y; } q.x = q.x0 + o[0]; q.y = q.y0 + o[1]; } G.o = o.slice(); }
  const borne = (id, x, y, dy, rot) => { bornes[id] = { x, y, dx: 0, dy, e: cria('circle', { class: 'borne', cx: x, cy: y, r: 6, 'data-ponto': id }, gB) }; bornes[id].e.innerHTML = `<title>${id.replace(':', ', borne ')}</title>`; bornes[id].e.dataset.de = id.split(':')[0]; if (rot) { const t = cria('text', { class: 'num', x: x + (rot === 'e' ? -10 : 10), y: y + 4, 'text-anchor': rot === 'e' ? 'end' : 'start' }, gComp); t.textContent = id.split(':')[1]; t.dataset.de = id.split(':')[0]; } };
  const contato = (comp, a, b, tipo, x) => { const g = cria('g', { class: `comp-el contato ${tipo}`, transform: `translate(${x} 0)`, 'data-de': comp }, gComp);
    g.innerHTML = `<path d="M0 ${Y.yA1 + 6}V${Y.yA1 + 28}M0 ${Y.yA2 - 6}V${Y.yA2 - 28}"/><path class="lamina" d="M0 ${Y.yA2 - 28}L${tipo === 'na' ? -11 : 9} ${Y.yA1 + 26}"/>${tipo === 'nf' ? `<path d="M0 ${Y.yA1 + 28}H11"/>` : ''}`;
    borne(`${comp}:${a}`, x, Y.yA1, -1, 'd'); borne(`${comp}:${b}`, x, Y.yA2, 1, 'd'); vivos.push((S) => { const at = S.pn.pressos[comp] ? S.pn.pressos[comp].on : comp in S.el.rele ? S.el.rele[comp] : S.el.acion[comp]; g.classList.toggle('fechado', !!at !== (tipo === 'nf')); g.classList.toggle('atuado', !!at); }); return g; };
  const grupo = (id, x1, x2, nome, acao) => { const g = cria('g', { class: 'grupo-el' + (acao ? ' clicavel' : ''), 'data-de': id }, gComp); if (acao) { g.dataset.acao = acao; g.dataset.id = id; } g.innerHTML = `<rect class="cx" x="${x1 - 22}" y="${Y.yA1 - 44}" width="${x2 - x1 + 44 + 18}" height="${acao ? 26 : 22}" rx="3"/><text class="id" x="${(x1 + x2) / 2 + 9}" y="${Y.yA1 - 27}" text-anchor="middle">${nome}</text>${x2 > x1 ? `<path class="tracejado" d="M${x1 - 10} ${Y.yA1 + 42}H${x2 - 10}"/>` : ''}<title>${EL[id] ? EL[id].nome : ''}${acao === 'botao' ? ' (segure para acionar)' : acao ? ' (clique para acionar)' : ''}</title>`; vivos.push((S) => g.classList.toggle('on', !!(S.pn.pressos[id] ? S.pn.pressos[id].on : id in S.el.rele ? S.el.rele[id] : S.el.acion[id]))); };
  /** Refaz o desenho a partir do que está na bancada: contatos e sensores na linha de cima, cargas na de baixo, CLP embaixo. */
  function construir() {
    gFix.innerHTML = ''; gComp.innerHTML = ''; gB.innerHTML = ''; for (const k in bornes) delete bornes[k]; for (const k in grupos) delete grupos[k]; vivos.length = 0;
    const na = new Set(S.montados), lista = F.el.filter((c) => { const d = F.donos[c.id]; return !d || na.has(d); }), de = (...ts) => lista.filter((c) => ts.includes(c.tipo));
    EL = Object.fromEntries(lista.map((c) => [c.id, c]));
    // ---- onde fica cada coisa (da esquerda para a direita, na mesma ordem e com os mesmos espaços de antes)
    let x = 90; const XA = {}, XT = {}, XS = {}, XC = {};
    for (const c of de('emergencia', 'botao', 'chave', 'contato_press', 'rele')) { c.contatos.forEach(([a], i) => { XA[`${c.id}:${a}`] = x + i * 40; }); x += (c.contatos.length - 1) * 40 + 70; }
    x += 15; for (const c of de('temporizador')) { XT[c.id] = x; x += 105; }
    for (const c of de('sensor')) { XS[c.id] = x; x += 90; }
    let xc = 300; const grupoC = (ts, passo, antes) => { const l = de(...ts); if (!l.length) return; xc += antes; for (const c of l) { XC[c.id] = xc; xc += passo; } };
    grupoC(['rele'], 70, 0); grupoC(['temporizador'], 70, 0); grupoC(['solenoide'], 80, 40); grupoC(['lampada', 'sirene'], 70, 30);
    const W = Math.max(1560, x + 40, xc + 40), temClp = na.has('CLP'); Wb = W - 40;
    // ---- barras de alimentação e fonte
    gFix.innerHTML = `<path class="barra-el mais trilho-el" data-ponto="G1:+" d="M60 ${Y.yMais}H${W - 40}"/><path class="barra-el zero trilho-el" data-ponto="G1:-" d="M60 ${Y.yZero}H${W - 40}"/><text class="nome mais-t" x="${W - 32}" y="${Y.yMais + 5}" text-anchor="start">+24 V</text><text class="nome zero-t" x="${W - 32}" y="${Y.yZero + 5}" text-anchor="start">0 V</text>
    <g class="fonte clicavel" data-acao="fonte"><title>Liga ou desliga a fonte G1</title><path d="M36 ${Y.yMais}V${Y.yMais + 150}M36 ${Y.yZero}V${Y.yZero - 190}M36 ${Y.yMais}H60M36 ${Y.yZero}H60"/><rect x="12" y="${Y.yMais + 150}" width="48" height="64" rx="3"/><text class="id" x="36" y="${Y.yMais + 176}" text-anchor="middle">G1</text><text class="estado" x="36" y="${Y.yMais + 198}" text-anchor="middle"></text></g>`;
    bornes['G1:+'] = { barra: true, y: Y.yMais, dy: 1 }; bornes['G1:-'] = { barra: true, y: Y.yZero, dy: -1 };
    // ---- contatos (linha de cima)
    for (const c of de('emergencia', 'botao', 'chave', 'contato_press', 'rele')) { const m_ = abre(), id = c.id, xs = c.contatos.map(([a]) => XA[`${id}:${a}`]); c.contatos.forEach(([a, b, t], i) => contato(id, a, b, t, xs[i])); fecha(`${id}:c`, m_, [xs[0] - 24, xs[xs.length - 1] + 42, Y.yA1 - 46, Y.yA2 + 10]); const m2 = abre(); grupo(id, xs[0], xs[xs.length - 1], c.tipo === 'emergencia' ? `${id} emergência` : c.tipo === 'chave' ? `${id} chave` : id, c.tipo === 'botao' ? 'botao' : c.tipo === 'emergencia' || c.tipo === 'chave' ? 'chave' : null); const G = grupos[`${id}:c`], ex = [...gComp.children].slice(m2[0]); for (const e of ex) { e.dataset.g = `${id}:c`; e.dataset.mover = '1'; } G.els.push(...ex); }
    for (const id in XT) { const m_ = abre(), x = XT[id], g = cria('g', { class: 'comp-el contato comut', 'data-de': id }, gComp); g.innerHTML = `<path d="M0 ${Y.yA1 + 6}V${Y.yA1 + 26}M-20 ${Y.yA2 - 6}V${Y.yA2 - 26}M20 ${Y.yA2 - 6}V${Y.yA2 - 26}"/><path class="lamina" d="M0 ${Y.yA1 + 26}L-20 ${Y.yA2 - 26}"/>`; g.setAttribute('transform', `translate(${x} 0)`);
      borne(`${id}:15`, x, Y.yA1, -1, 'd'); borne(`${id}:16`, x - 20, Y.yA2, 1, 'e'); borne(`${id}:18`, x + 20, Y.yA2, 1, 'd'); const cab = cria('g', { class: 'grupo-el clicavel', 'data-comp-el': id, 'data-de': id }, gComp); cab.innerHTML = `<rect class="cx" x="${x - 40}" y="${Y.yA1 - 44}" width="96" height="26" rx="3"/><text class="id" x="${x + 8}" y="${Y.yA1 - 27}" text-anchor="middle">${id}</text><title>Contato temporizado de ${id} (clique para ajustar o tempo)</title>`;
      vivos.push((S) => { const q = S.el.kts[id]; if (!q) return; g.querySelector('.lamina').setAttribute('d', `M0 ${Y.yA1 + 26}L${q.on ? 20 : -20} ${Y.yA2 - 26}`); cab.classList.toggle('on', q.on); cab.querySelector('.id').textContent = `${id} ${fmt(q.ajuste)} s`; }); fecha(`${id}:c`, m_, [x - 42, x + 58, Y.yA1 - 46, Y.yA2 + 10]); }
    for (const id in XS) { const m_ = abre(), x = XS[id], g = cria('g', { class: 'comp-el sensor-el', transform: `translate(${x} 0)`, 'data-de': id }, gComp); g.innerHTML = `<rect x="-24" y="${Y.yA1 + 20}" width="48" height="40" rx="2"/><path d="M0 ${Y.yA1 + 6}V${Y.yA1 + 20}M-14 ${Y.yA2 - 6}V${Y.yA2 - 20}M14 ${Y.yA2 - 6}V${Y.yA2 - 20}"/><path d="M-9 ${Y.yA1 + 40}L0 ${Y.yA1 + 31}L9 ${Y.yA1 + 40}L0 ${Y.yA1 + 49}Z"/><text class="id" x="0" y="${Y.yA1 - 27}" text-anchor="middle">${id}</text><text class="num" x="-28" y="${Y.yA1 + 12}" text-anchor="end">BN</text><title>${EL[id].nome}</title>`;
    borne(`${id}:BN`, x, Y.yA1, -1); borne(`${id}:BU`, x - 14, Y.yA2, 1, 'e'); borne(`${id}:BK`, x + 14, Y.yA2, 1, 'd'); vivos.push((S) => { const q = S.el.sens[id]; if (!q) return; g.classList.toggle('on', q.saida); g.classList.toggle('ativo', q.ativo); }); fecha(`${id}:c`, m_, [x - 32, x + 32, Y.yA1 - 46, Y.yA2 + 10]); }
    // ---- cargas (linha de baixo)
    for (const id in XC) { const m_ = abre(), x = XC[id], c = EL[id], [a, b] = c.carga, ym = (Y.yC1 + Y.yC2) / 2, g = cria('g', { class: `comp-el carga t-${c.tipo}${c.cor ? ' ' + c.cor : ''}${c.tipo === 'temporizador' ? ' clicavel' : ''}`, transform: `translate(${x} 0)`, 'data-de': id }, gComp); if (c.tipo === 'temporizador') g.dataset.compEl = id;
    const corpo = c.tipo === 'rele' ? `<rect class="corpo" x="-14" y="${ym - 10}" width="28" height="20"/>` : c.tipo === 'temporizador' ? `<rect class="corpo" x="-14" y="${ym - 10}" width="28" height="20"/><rect class="cheio" x="-14" y="${ym - 10}" width="7" height="20"/>` : c.tipo === 'solenoide' ? `<rect class="corpo" x="-14" y="${ym - 10}" width="28" height="20"/><path d="M-14 ${ym + 10}L14 ${ym - 10}"/>` : c.tipo === 'lampada' ? `<circle class="corpo" cx="0" cy="${ym}" r="12"/><path d="M-8.5 ${ym - 8.5}L8.5 ${ym + 8.5}M-8.5 ${ym + 8.5}L8.5 ${ym - 8.5}"/>` : `<path class="corpo" d="M-12 ${ym - 10}V${ym + 10}A10 10 0 0 0 -12 ${ym - 10}Z" transform="translate(6 0)"/>`;
    g.innerHTML = `<path d="M0 ${Y.yC1 + 6}V${ym - (c.tipo === 'lampada' ? 12 : 10)}M0 ${Y.yC2 - 6}V${ym + (c.tipo === 'lampada' ? 12 : 10)}"/>${corpo}<text class="id" x="20" y="${ym + 5}">${id}</text><title>${c.nome}</title>`;
    borne(`${id}:${a}`, x, Y.yC1, -1, 'e'); borne(`${id}:${b}`, x, Y.yC2, 1, 'e'); vivos.push((S) => g.classList.toggle('on', !!S.el.energ[id])); fecha(`${id}:b`, m_, [x - 22, x + 46, Y.yC1 - 10, Y.yC2 + 10]); }
    // ---- CLP
    const mClp = abre(); if (temClp) { const g = cria('g', { class: 'comp-el clp-el', 'data-de': 'CLP' }, gComp); g.innerHTML = `<rect class="cx" x="130" y="${Y.yClp}" width="1250" height="120" rx="5"/><text class="id" x="780" y="${Y.yClp + 76}" text-anchor="middle">S7-1200 · CPU 1212C DC/DC/DC</text><text class="estado" x="780" y="${Y.yClp + 100}" text-anchor="middle"></text>
      <path class="tracejado" d="M475 ${Y.yClp}V${Y.yClp + 120}M960 ${Y.yClp}V${Y.yClp + 120}"/><text class="num" x="300" y="${Y.yClp + 50}" text-anchor="middle">alimentação e comuns</text><text class="num" x="712" y="${Y.yClp + 50}" text-anchor="middle">entradas digitais</text><text class="num" x="1166" y="${Y.yClp + 50}" text-anchor="middle">saídas digitais</text>`;
    for (const k in XCLP) { const x = XCLP[k]; borne(`CLP:${k}`, x, Y.yClp, -1); const t = cria('text', { class: 'num pino', x, y: Y.yClp + 20, 'text-anchor': 'middle' }, g); t.textContent = /^[IQ]\d/.test(k) ? `%${k[0]}0.${k[1]}` : k; if (/^[IQ]\d/.test(k)) { const l = cria('circle', { class: 'led', cx: x, cy: Y.yClp + 32, r: 4 }, g); vivos.push((S) => l.classList.toggle('on', S.clp.on && (k[0] === 'I' ? S.clp.I[+k[1]] : S.clp.run && S.clp.Q[+k[1]]))); } }
    vivos.push((S) => { g.querySelector('.estado').textContent = !S.clp.on ? 'sem alimentação' : S.clp.run ? 'RUN' : 'STOP'; g.classList.toggle('on', S.clp.on); }); }
    if (temClp) fecha('CLP:b', mClp, [130, 1380, Y.yClp, Y.yClp + 120]);
    // ---- alça de arrastar de cada grupo, posição que o aluno deu e símbolos recém-largados
    for (const k in grupos) { const G = grupos[k], r = G.ret, pg = cria('rect', { class: 'pega-el', x: r[0], y: r[2], width: r[1] - r[0], height: r[3] - r[2], 'data-g': k, 'data-mover': '1', 'data-de': k.split(':')[0] }); pg.innerHTML = '<title>Arraste para mudar de lugar</title>'; gComp.insertBefore(pg, gComp.firstChild); G.els.push(pg);
      const item = F.donos[k.split(':')[0]], L = largadas[item]; if (L) { const i = L.n++; L.feito = true; api.enviar({ cmd: 'dmover', id: `e:${k}`, x: Math.round((L.x + i * L.dx - (r[0] + r[1]) / 2) / 10) * 10, y: Math.round((L.y + i * L.dy - (r[2] + r[3]) / 2) / 10) * 10 }, true); } }
    for (const i in largadas) if (largadas[i].feito) delete largadas[i];
    let H = temClp ? 680 : 480; B.tamanho(W, H);
  }
  /** Aplica em cada grupo a posição guardada (o desvio em relação ao lugar automático). */
  function posicoes() { for (const k in grupos) { const o = S.dpos[`e:${k}`] || [0, 0], G = grupos[k]; if (o[0] !== G.o[0] || o[1] !== G.o[1]) mover(k, o); } }

  function ponta(id, outro) { const b = bornes[id]; if (!b.barra) return b; const o = bornes[outro]; return { x: o.barra ? 76 : o.x, y: b.y, dx: 0, dy: b.dy, barra: true }; }
  /** Devolve [d, ponto de emenda na barra ou null]. Cabo para a barra: reto; se o borne aponta para o lado contrário, contorna. */
  function caminho(A, B2, i) {
    if (A.barra || B2.barra) { const a = A.barra ? B2 : A, r = A.barra ? A : B2; if (a.barra) return [`M${a.x} ${a.y}V${r.y}`, null];
      if (a.x < 55 || a.x > Wb + 5) { const y2 = a.y + (a.dy < 0 ? -64 : 30); return [`M${a.x} ${a.y}V${y2}`, null, [a.x, y2, r.y === Y.yMais ? 'mais' : 'zero']]; }   /* fora do alcance das barras: símbolo de potencial */
      const sai = a.dy * (r.y - a.y) > 0; if (sai) return [`M${a.x} ${a.y}V${r.y}`, [a.x, r.y]]; const dx = 16 + (i % 3) * 5; return [`M${a.x} ${a.y}v${a.dy * 12}h${dx}V${r.y}`, [a.x + dx, r.y]]; }
    const k = Math.max(30, Math.min(120, Math.abs(B2.y - A.y) * 0.5 + Math.abs(B2.x - A.x) * 0.15)); return [`M${A.x} ${A.y}C${A.x} ${A.y + A.dy * k} ${B2.x} ${B2.y + B2.dy * k} ${B2.x} ${B2.y}`, null];
  }
  let rev = -1, linhas = [], S = null, modoMM = false, Wb = 1520; const visor = B.barra.querySelector('.mm-visor'), pv = cria('circle', { class: 'prova v', r: 10 }, svg), pp = cria('circle', { class: 'prova p', r: 10 }, svg);
  let chave = '';
  function refazer() {
    const ch = S.montados.join() + '|' + S.kitRev; if (ch !== chave) { chave = ch; construir(); }
    posicoes(); cabos();
  }
  function cabos() {
    linhas.forEach((l) => l.e.remove()); linhas = [];
    S.fios.forEach(([a, b], i) => { if (!bornes[a] || !bornes[b]) return; const [d, no, pot] = caminho(ponta(a, b), ponta(b, a), i), cor = S.cores && F.coresCabo[S.cores[`${a}|${b}`]]; if (cor) linhas.push({ e: cria('path', { class: 'capa-cabo', d, stroke: cor[1] }, gLin), a });
      const e = cria('path', { class: 'cabo', d, 'data-lig': `${a}|${b}` }, gLin);
      if (pot) { const g = cria('g', { class: `pot ${pot[2]}`, transform: `translate(${pot[0]} ${pot[1]})`, 'data-lig': `${a}|${b}` }, gLin); g.innerHTML = `<circle r="5"/><text x="9" y="4">${pot[2] === 'mais' ? '+24 V' : '0 V'}</text><title>Ligado à barra de ${pot[2] === 'mais' ? '+24 V' : '0 V'} (clique para tirar este cabo)</title>`; linhas.push({ e: g, a }); } e.innerHTML = `<title>Clique para tirar este cabo${cor ? ` (${cor[0].toLowerCase()})` : ''}. Botão direito ou tecla C: pintar com a cor escolhida</title>`; linhas.push({ e, a });
      if (no) linhas.push({ e: cria('circle', { class: 'no', cx: no[0], cy: no[1], r: 3.2 }, gLin), a }); });
  }
  const classe = (v) => (v === 24 ? 'v24' : v === 0 ? 'v0' : v === 12 ? 'v12' : 'nd');
  function vivo() {
    const n = S.el.niveis; for (const l of linhas) { const c = classe(n[l.a]); if (l.c !== c) { l.e.classList.remove('v24', 'v0', 'v12', 'nd'); l.e.classList.add(c); l.c = c; } }
    for (const id in bornes) { const b = bornes[id]; if (b.barra) continue; const c = classe(n[id]); if (b.c !== c) { b.e.classList.remove('v24', 'v0', 'v12', 'nd'); b.e.classList.add(c); b.c = c; } }
    for (const f of vivos) f(S); const on = S.el.fonte && !S.el.curto, est = gFix.querySelector('.estado'); gFix.classList.toggle('on', on); if (est) est.textContent = S.el.curto ? 'CURTO' : S.el.fonte ? 'ligada' : 'deslig.';
    const mm = S.mm; for (const [k, e] of [['v', pv], ['p', pp]]) { const b = mm[k] && bornes[mm[k]]; e.style.display = modoMM && b ? '' : 'none'; if (b) { e.setAttribute('cx', b.barra ? 100 + (k === 'p' ? 30 : 0) : b.x); e.setAttribute('cy', b.y); } }
    if (modoMM) visor.textContent = mm.modo === 'V' ? `${mm.texto} V` : `${mm.texto} Ω${mm.bip ? ' ♪' : ''}`;
  }
  // arrastar um grupo do desenho: os bornes e os cabos dele acompanham; ao soltar, o lugar novo vai para o núcleo
  let arr = null, arrastou = false;
  // Botão de segurar (S1, S2...): um toque curto dá um pulso; segurando parado, fica apertado; se o ponteiro andar, é arrasto e o botão solta.
  const aperta = (bt, v) => { if (bt.on === v) return; bt.on = v; api.enviar({ cmd: 'botao', id: bt.id, v }); bt.e.classList.toggle('apertado', v); };
  svg.addEventListener('pointerdown', (ev) => { arrastou = false; if (ev.button > 0 || ev.target.closest('[data-ponto]')) return; const e = ev.target.closest('[data-g]'), b = ev.target.closest('[data-acao="botao"]'); if (!e && !b) return; ev.preventDefault();
    const k = e ? e.dataset.g : null, [x, y] = B.pt(ev), bt = b ? { id: b.dataset.id, e: b, on: false } : null; arr = { k, o0: k ? grupos[k].o.slice() : [0, 0], x, y, x0: ev.clientX, y0: ev.clientY, andou: false, bt };
    if (bt) bt.t = setTimeout(() => { if (arr && arr.bt === bt && !arr.andou) aperta(bt, true); }, 170); });
  window.addEventListener('pointermove', (ev) => { if (!arr || !arr.k) return; if (!arr.andou && Math.hypot(ev.clientX - arr.x0, ev.clientY - arr.y0) < (arr.bt && arr.bt.on ? 14 : 5)) return;
    if (!arr.andou && arr.bt) { clearTimeout(arr.bt.t); aperta(arr.bt, false); } arr.andou = true; const [x, y] = B.pt(ev); mover(arr.k, [Math.round((arr.o0[0] + x - arr.x) / 10) * 10, Math.round((arr.o0[1] + y - arr.y) / 10) * 10]); cabos(); vivo(); });
  const fimArr = () => { if (!arr) return; const a = arr; arr = null;
    if (!a.andou) { if (a.bt) { clearTimeout(a.bt.t); if (a.bt.on) aperta(a.bt, false); else { aperta(a.bt, true); setTimeout(() => aperta(a.bt, false), 260); } } return; }
    arrastou = true; const o = grupos[a.k].o; api.enviar({ cmd: 'dmover', id: `e:${a.k}`, x: o[0], y: o[1] }); api.marcar(a.k.split(':')[0]); };
  window.addEventListener('pointerup', fimArr); window.addEventListener('pointercancel', fimArr);
  svg.addEventListener('contextmenu', (ev) => { const l = ev.target.closest('[data-lig]'); if (l) { ev.preventDefault(); api.pintar(l.dataset.lig); } });
  svg.addEventListener('pointerover', (ev) => { const c = ev.target.closest('[data-de]'), l = ev.target.closest('[data-lig]'); api.sobre(c ? c.dataset.de : null); api.sobreLig(l ? l.dataset.lig : null); });
  svg.addEventListener('pointerleave', () => { api.sobre(null); api.sobreLig(null); });
  svg.addEventListener('click', (ev) => {
    if (arrastou) { arrastou = false; return; }
    const p = ev.target.closest('[data-ponto]'); if (p) return api.ponto(p.dataset.ponto);
    const l = ev.target.closest('[data-lig]'); if (l) { const [a, b] = l.dataset.lig.split('|'); return api.remover({ tipo: 'fio', a, b }); }
    const ac = ev.target.closest('[data-acao]'); if (ac) { if (ac.dataset.acao === 'fonte') api.enviar({ cmd: 'fonte' }); else if (ac.dataset.acao === 'chave') api.enviar({ cmd: 'chave', id: ac.dataset.id }); if (ac.dataset.id) api.marcar(ac.dataset.id); return; }
    const kt = ev.target.closest('[data-comp-el]'); if (kt) { api.selecionar(kt.dataset.compEl); return api.ajustar({ cmd: 'tempo', id: kt.dataset.compEl }, ev.clientX, ev.clientY); }
    const de = ev.target.closest('[data-de]'); if (de) api.selecionar(de.dataset.de); else api.marcar(null);
  });
  B.barra.addEventListener('click', (ev) => { const a = ev.target.dataset.a; if (a === 'limpar') api.limpar('fios'); if (a === 'mm') api.multimetro(); });
  return {
    atualizar(novo) { S = novo; if (S.rev !== rev) { rev = S.rev; refazer(); } vivo(); },
    pendente(id) { for (const k in bornes) if (bornes[k].e) bornes[k].e.classList.toggle('pend', k === id); gFix.querySelectorAll('.trilho-el').forEach((e) => e.classList.toggle('pend', e.dataset.ponto === id)); svg.classList.toggle('ligando', !!id && !!bornes[id]); },
    eco(ids) { svg.querySelectorAll('[data-de]').forEach((e) => e.classList.toggle('eco', ids.has(e.dataset.de))); },
    centroTela(ids) { const a = B.raiz.getBoundingClientRect(); for (const e of svg.querySelectorAll('.pega-el')) { if (!ids.has(e.dataset.de)) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x > a.left && x < a.right && y > a.top && y < a.bottom) return [x, y]; } return null; },
    /** Um componente recém-criado vai para onde o aluno soltou (o desenho ainda vai ser refeito com ele). */
    /** A peça recém-criada nasce aqui: o 1º símbolo dela no ponto dado e os seguintes a cada (dx, dy). */
    largar(itemId, x, y, dx = 0, dy = 150) { largadas[itemId] = { x, y, dx, dy, n: 0 }; },
    multimetro(on) { modoMM = on; visor.hidden = !on; B.barra.querySelector('[data-a="mm"]').classList.toggle('sel', on); svg.classList.toggle('medindo', on); },
  };
}

// =================================================================== folha única: pneumática e comando elétrico no mesmo desenho
/**
 * Uma folha só, como a do FluidSIM: os símbolos pneumáticos e os elétricos ficam no mesmo desenho, com um zoom, um arrasto de
 * fundo e uma paleta. A parte pneumática nasce à esquerda e o comando elétrico à direita, mas tudo pode ser arrastado para
 * qualquer lugar da folha. Por dentro são duas camadas (camada pn e camada el), cada uma com as suas regras de ligação.
 */
export function criarFolha(host, F, api) {
  const EX = 1580, EY = 100;
  const B = criarBase(host, EX + 1560, 880, 'Via azul + via azul = tubo · borne + borne = cabo · clique no tubo ou no cabo para tirar · arraste os símbolos · role para aproximar');
  const fundo = cria('g', { class: 'folha-fundo' }, B.svg); fundo.innerHTML = `<text x="24" y="34">PNEUMÁTICA</text><text x="${EX + 12}" y="${EY - 22}">COMANDO ELÉTRICO · 24 Vcc</text>`;
  const cP = B.camada('pn', 0, 0), cE = B.camada('el', EX, EY);
  B.barra.innerHTML = `<button class="botao so-icone fica" data-a="barra" title="Esconder ou mostrar os botões do diagrama" aria-label="Esconder ou mostrar os botões do diagrama">☰</button><b class="fica">Diagrama</b><span class="leg"><i class="l-com"></i>ar<i class="l-sem"></i>sem ar<i class="l-24"></i>+24 V<i class="l-0"></i>0 V<i class="l-12"></i>12 V<i class="l-nd"></i>sem tensão</span><span class="esp"></span>
    <button class="botao" data-a="excluir" disabled title="Exclui o componente selecionado, com os tubos e os cabos dele">Excluir (Del)</button>`;
  B.barra.append(cP.barra, cE.barra); const ver = document.createElement('span'); ver.className = 'dg-sub dg-ver';
  ver.innerHTML = '<button class="botao" data-a="menos" title="Afastar">−</button><button class="botao" data-a="mais" title="Aproximar">+</button><button class="botao" data-a="enq" title="Mostrar a folha inteira">Tudo</button><button class="botao" data-a="verpn" title="Aproximar na parte pneumática">Pneumática</button><button class="botao" data-a="verel" title="Aproximar no comando elétrico">Elétrica</button>'; B.barra.append(ver);
  const pn = criarDiagramaPneumatico(cP, F, api), el = criarDiagramaEletrico(cE, F, api), paleta = paletaDaFolha(B, F, api); let chavePal = '';
  B.barra.querySelector('[data-a="excluir"]').addEventListener('click', () => api.excluir());
  { const lembra = (v) => { try { if (v === undefined) return localStorage.getItem('ep.dgbarra') === '1'; localStorage.setItem('ep.dgbarra', v ? '1' : '0'); } catch (e) { /* sem armazenamento */ } return false; }, bt = B.barra.querySelector('[data-a="barra"]'), por = (v) => { B.barra.classList.toggle('recolhida', v); bt.textContent = v ? '☰ Botões' : '☰'; };
    bt.addEventListener('click', () => { const v = !B.barra.classList.contains('recolhida'); por(v); lembra(v); }); por(lembra()); }
  const folga = (r) => [r[0] - 30, r[1] - 30, r[2] + 60, r[3] + 60];
  ver.addEventListener('click', (ev) => { const a = ev.target.dataset.a; if (a === 'enq') B.enquadrar(); else if (a === 'verpn') B.ver(folga(cP.regiao())); else if (a === 'verel') B.ver(folga(cE.regiao())); else if (a === 'mais') B.zoom(1 / 1.3); else if (a === 'menos') B.zoom(1.3); });
  B.svg.addEventListener('click', (ev) => { if (ev.target === B.svg) api.marcar(null); });
  return {
    pn, el,
    atualizar(S) { pn.atualizar(S); el.atualizar(S); const ch = S.montados.join() + '|' + S.kitRev; if (ch !== chavePal) { chavePal = ch; paleta(S); } },
    pendente(id) { pn.pendente(id); el.pendente(id); },
    eco(ids) { pn.eco(ids); el.eco(ids); },
    centroTela(ids) { return pn.centroTela(ids) || el.centroTela(ids); },
    multimetro(on) { el.multimetro(on); },
    /** Ponto da folha embaixo de um ponto da tela, ou null se estiver fora do desenho. */
    ptTela(cx, cy) { const r = B.svg.getBoundingClientRect(); if (!r.width || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null; const q = B.pt({ clientX: cx, clientY: cy }); return [Math.round(q[0] / 10) * 10, Math.round(q[1] / 10) * 10]; },
    /** Um componente recém-criado vai para onde o aluno soltou: o símbolo pneumático, se a peça tem um; senão, o símbolo elétrico. */
    largar(itemId, tipo, x, y) { const T = F.tipos[tipo] || {}; if (T.ar) { pn.largar(itemId, x, y); if (T.el) { if (/^cil/.test(tipo)) el.largar(itemId, x - EX + 30, y - EY + 190, 90, 0); else el.largar(itemId, x - EX + 210, y - EY, 90, 0); } } else if (T.el) el.largar(itemId, x - EX, y - EY, 0, 150); },
    ver: (r) => B.ver(r), enquadrar: () => B.enquadrar(), origemEl: [EX, EY],
  };
}
