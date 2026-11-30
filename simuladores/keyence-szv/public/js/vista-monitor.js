// Desenho da "monitor view" (zonas + pontos medidos), usado pelo display do SZ-V e pelo SZ-V Configurator.
// Coordenadas do scanner em mm: x à direita, y para a frente; a origem é a origem da zona de proteção.
const SZV = window.SZV;

export const CORES = {
  protA: { fill: 'rgba(255,96,96,0.30)', line: '#e01818' },
  warnA: { fill: 'rgba(255,228,40,0.22)', line: '#d9a400' },
  warnB: { fill: 'rgba(255,150,40,0.18)', line: '#e07000' },
  sim: { fill: 'rgba(80,160,255,0.22)', line: '#1d6fe0' },
};

// cria a transformação mm -> px
export function transf({ cx, cy, esc, rot = 0 }) {
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return {
    p: (x, y) => { const X = x * c - y * s, Y = x * s + y * c; return [cx + X * esc, cy - Y * esc]; },
    inv: (px, py) => { const X = (px - cx) / esc, Y = (cy - py) / esc; return [X * c + Y * s, -X * s + Y * c]; },
    esc, rot,
  };
}

export function caminhoPerfil(ctx, T, perfil) {
  ctx.beginPath();
  const [ox, oy] = T.p(0, 0); ctx.moveTo(ox, oy);
  for (let i = 0; i < SZV.N; i++) {
    const r = perfil[i];
    const [x, y] = r > 0 ? T.p(r * SZV.COS[i], r * SZV.SEN[i]) : [ox, oy];
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function desenharZona(ctx, T, perfil, cor, { pontosUsuario = false, espessura = 1.5 } = {}) {
  if (!perfil || !SZV.temZona(perfil)) return;
  caminhoPerfil(ctx, T, perfil);
  ctx.fillStyle = cor.fill; ctx.fill();
  ctx.strokeStyle = cor.line; ctx.lineWidth = espessura; ctx.stroke();
  if (pontosUsuario) {
    ctx.fillStyle = '#1d4fd8';
    for (const [x, y] of SZV.vertices(perfil)) { const [px, py] = T.p(x, y); ctx.fillRect(px - 2.5, py - 2.5, 5, 5); }
  }
}

// grade cartesiana (mm) e área configurável / cega
export function desenharFundo(ctx, T, w, h, { grade = 1000, rmax = 0, cego = true, rotulos = false, corGrade = '#d8dde3', corEixo = '#9aa4ad', fonte = '9px Arial' } = {}) {
  ctx.fillStyle = rmax ? '#e9eaeb' : '#fff'; ctx.fillRect(0, 0, w, h);
  if (rmax) {                                                     // área configurável em branco (meio círculo de -5° a 185°)
    ctx.beginPath(); const [ox, oy] = T.p(0, 0); ctx.moveTo(ox, oy);
    for (let g = -5; g <= 185; g += 1) { const a = g * Math.PI / 180; const [x, y] = T.p(rmax * Math.cos(a), rmax * Math.sin(a)); ctx.lineTo(x, y); }
    ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
  }
  // linhas da grade
  const [x0, y0] = T.inv(0, 0), [x1, y1] = T.inv(w, h), [x2, y2] = T.inv(w, 0), [x3, y3] = T.inv(0, h);
  const xs = [x0, x1, x2, x3], ys = [y0, y1, y2, y3];
  const xmin = Math.floor(Math.min(...xs) / grade) * grade, xmax = Math.max(...xs), ymin = Math.floor(Math.min(...ys) / grade) * grade, ymax = Math.max(...ys);
  ctx.lineWidth = 1; ctx.font = fonte; ctx.fillStyle = '#7d8790';
  for (let x = xmin; x <= xmax; x += grade) {
    ctx.strokeStyle = x === 0 ? corEixo : corGrade;
    const [a, b] = T.p(x, ymin), [c, d] = T.p(x, ymax); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    if (rotulos && x !== 0) { const [px, py] = T.p(x, 0); ctx.fillText(String(x), px + 2, py - 2); }
  }
  for (let y = ymin; y <= ymax; y += grade) {
    ctx.strokeStyle = y === 0 ? corEixo : corGrade;
    const [a, b] = T.p(xmin, y), [c, d] = T.p(xmax, y); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    if (rotulos && y !== 0) { const [px, py] = T.p(0, y); ctx.fillText(String(y), px + 2, py - 2); }
  }
  if (cego) {                                                     // área cega atrás do scanner (fora de -5° a 185°)
    ctx.beginPath(); const [ox, oy] = T.p(0, 0); ctx.moveTo(ox, oy);
    const R = 200000;
    for (let g = -5; g >= -175; g -= 5) { const a = g * Math.PI / 180; const [x, y] = T.p(R * Math.cos(a), R * Math.sin(a)); ctx.lineTo(x, y); }
    const a = -175 * Math.PI / 180; const [x, y] = T.p(R * Math.cos(a), R * Math.sin(a)); ctx.lineTo(x, y);
    ctx.closePath(); ctx.fillStyle = 'rgba(120,124,128,0.55)'; ctx.fill();
  }
}

// pontos medidos (feixes) — azul como no display; d = distâncias (mm), passo = desenhar 1 a cada n
export function desenharPontos(ctx, T, d, { cor = '#1f4fff', passo = 1, raio = 1.1, perfilProt = null, corDet = '#ff2020' } = {}) {
  if (!d) return;
  for (let i = 0; i < d.length; i += passo) {
    const r = d[i]; if (!(r > 0)) continue;
    const [x, y] = T.p(r * SZV.COS[i], r * SZV.SEN[i]);
    ctx.fillStyle = perfilProt && r < perfilProt[i] ? corDet : cor;
    ctx.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }
}

// ícone do scanner na origem (amarelo, como no display e no Configurator)
export function desenharScanner(ctx, T, tam = 9) {
  const [x, y] = T.p(0, 0);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-T.rot * Math.PI / 180);
  ctx.fillStyle = '#f2b705'; ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-tam, 2); ctx.lineTo(-tam * 0.8, -tam); ctx.lineTo(tam * 0.8, -tam); ctx.lineTo(tam, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#222'; ctx.fillRect(-tam * 0.6, -tam * 0.55, tam * 1.2, tam * 0.35);
  ctx.restore();
}
