/**
 * Imagem da câmera do Sistema de Visão (canvas 2D). Usada pela tela do PC (script.js) e pela página do celular (vr.js):
 * o mesmo canvas vira a imagem do monitor do painel PN-01 na cena 3D.
 * Dois modos: AO VIVO (o que está sob a câmera agora) e CAPTURA (resultado da inspeção).
 */
const CAM_ESC = 74 / 0.35;          // px por metro: o disco (raio 0,35 m) aparece com raio 74 px
const CAM_TOPO = 26, CAM_RODAPE = 26;

function fundoCamera(c, W, H, deslocPx = 0) {
  c.fillStyle = '#07090c'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#16191e'; c.fillRect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE);
  c.strokeStyle = 'rgba(255,255,255,.05)';
  const passo = 18, ini = ((deslocPx % passo) + passo) % passo;   // taliscas da correia andam com o motor
  for (let x = ini; x < W; x += passo) { c.beginPath(); c.moveTo(x, CAM_TOPO); c.lineTo(x, H - CAM_RODAPE); c.stroke(); }
}

function barraTopo(c, W, texto, aoVivo) {
  c.fillStyle = '#0d1014'; c.fillRect(0, 0, W, CAM_TOPO);
  c.font = '600 11px ui-monospace, Consolas, monospace';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = '#8d96a4';
  c.fillText(texto, 10, 13);
  if (aoVivo) {
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(W - 62, 13, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fca5a5'; c.fillText('AO VIVO', W - 54, 13);
  }
}

function rodape(c, W, H, texto, cor = '#8d96a4') {
  c.fillStyle = '#0d1014'; c.fillRect(0, H - CAM_RODAPE, W, CAM_RODAPE);
  c.fillStyle = cor; c.font = '600 11px ui-monospace, Consolas, monospace';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText(texto, 10, H - 13);
}

// Disco metálico com furo central e 6 furos; devolve a posição dos furos (para as ferramentas)
function desenharDisco(c, cx, cy, R, defeito, variante) {
  const g = c.createRadialGradient(cx - R * 0.27, cy - R * 0.32, R * 0.13, cx, cy, R);
  g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.7, '#b9c0c8'); g.addColorStop(1, '#8a929c');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e9edf1'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#050608'; c.beginPath(); c.arc(cx, cy, R * 0.5, 0, Math.PI * 2); c.fill();
  const furos = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 - Math.PI / 2;
    const fx = cx + Math.cos(a) * R * 0.75, fy = cy + Math.sin(a) * R * 0.75;
    const falta = defeito === 'furo_faltante' && i === variante;
    furos.push({ fx, fy, falta });
    if (!falta) { c.fillStyle = '#050608'; c.beginPath(); c.arc(fx, fy, R * 0.14, 0, Math.PI * 2); c.fill(); }
  }
  if (defeito === 'risco') {
    const a = variante * Math.PI / 6;
    c.strokeStyle = 'rgba(40,30,25,.85)'; c.lineWidth = 2.2; c.beginPath();
    c.moveTo(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55);
    c.quadraticCurveTo(cx + Math.cos(a + 0.5) * R * 0.85, cy + Math.sin(a + 0.5) * R * 0.85, cx + Math.cos(a + 0.9) * R * 0.95, cy + Math.sin(a + 0.9) * R * 0.95);
    c.stroke();
  }
  return furos;
}

// AO VIVO: desenha a correia, as peças e o empurrador na posição real (dados do servidor)
export function desenharAoVivo(cv, est, G, numInspecao, flash) {
  const c = cv.getContext('2d', { willReadFrequently: true }); // canvas na CPU: upload barato para a textura 3D
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, R = G.R * CAM_ESC;
  fundoCamera(c, W, H, est.correia * CAM_ESC);
  c.save();
  c.beginPath(); c.rect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE); c.clip();

  // empurrador do cilindro (entra pela parte de baixo da imagem)
  const face = G.CIL_Z_RECUADO - est.cilindro * G.CIL_CURSO;
  const yFace = cy + face * CAM_ESC;
  const xCil = cx + (G.X_CIL - G.X_VISAO) * CAM_ESC, larg = G.CIL_MEIA_LARG * 2 * CAM_ESC;
  c.fillStyle = '#1d4ed8'; c.fillRect(xCil - larg / 2, yFace, larg, 10);
  c.fillStyle = '#9aa1aa'; c.fillRect(xCil - 4, yFace + 10, 8, H);

  // peças sobre a correia (e as que estão sendo empurradas)
  let sob = null;
  for (const p of est.pecas) {
    if (!['esteira', 'queda_rejeito'].includes(p.estado)) continue;
    const px = cx + (p.x - G.X_VISAO) * CAM_ESC, py = cy + p.z * CAM_ESC;
    if (px < -R || px > W + R) continue;
    desenharDisco(c, px, py, R, p.defeito, p.variante);
    if (Math.abs(p.x - G.X_VISAO) < 0.3 && p.estado === 'esteira') sob = p;
  }
  c.restore();

  // janela de busca da ferramenta (fixa)
  c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeStyle = sob ? 'rgba(96,165,250,.9)' : 'rgba(96,165,250,.45)';
  c.strokeRect(cx - R - 10, cy - R - 10, (R + 10) * 2, (R + 10) * 2);
  c.setLineDash([]);

  if (flash > 0) { c.fillStyle = `rgba(255,255,255,${0.75 * flash})`; c.fillRect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE); }

  barraTopo(c, W, `CAM 01 · INSP #${String(numInspecao).padStart(4, '0')}`, true);
  const texto = est.visao.processando ? 'Capturando e processando...'
    : sob ? `Peça #${sob.id} na janela · aguardando trigger` : 'Sem peça na janela · aguardando trigger';
  rodape(c, W, H, texto, sob ? '#93c5fd' : '#8d96a4');
}

// CAPTURA: imagem congelada no trigger, com as ferramentas de inspeção e o resultado
export function desenharVisao(cv, v, numInspecao = 0) {
  const c = cv.getContext('2d', { willReadFrequently: true }); // canvas na CPU: upload barato para a textura 3D
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, R = 74;
  fundoCamera(c, W, H);
  barraTopo(c, W, `CAM 01 · INSP #${String(numInspecao).padStart(4, '0')}`, false);

  if (!v || !v.resultadoSeq) {
    c.fillStyle = '#5e6774'; c.textAlign = 'center';
    c.fillText('AGUARDANDO TRIGGER', cx, cy);
    c.textAlign = 'left';
    rodape(c, W, H, 'Sem imagem');
    return;
  }

  const temPeca = v.bom !== null;
  const furos = temPeca ? desenharDisco(c, cx, cy, R, v.defeito, v.variante) : [];
  // ferramentas de inspeção
  c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeStyle = 'rgba(96,165,250,.8)';
  c.strokeRect(cx - R - 10, cy - R - 10, (R + 10) * 2, (R + 10) * 2);
  c.setLineDash([]);
  for (const f of furos) {
    c.strokeStyle = f.falta ? '#ef4444' : '#22c55e'; c.lineWidth = f.falta ? 2.5 : 1.5;
    c.beginPath(); c.arc(f.fx, f.fy, R * 0.2, 0, Math.PI * 2); c.stroke();
  }
  if (v.defeito === 'risco') {
    const a = v.variante * Math.PI / 6 + 0.45;
    c.strokeStyle = '#ef4444'; c.lineWidth = 2.5;
    c.strokeRect(cx + Math.cos(a) * R * 0.78 - 24, cy + Math.sin(a) * R * 0.78 - 24, 48, 48);
  }
  const ok = v.resultado === 'OK';
  c.fillStyle = ok ? '#16a34a' : '#dc2626';
  c.beginPath(); c.roundRect(W - 70, 4, 62, 18, 4); c.fill();
  c.fillStyle = '#fff'; c.font = '800 12px ui-monospace, Consolas, monospace'; c.textAlign = 'center';
  c.fillText(v.resultado, W - 39, 13.5);
  c.textAlign = 'left';
  const furosOk = furos.filter(f => !f.falta).length;
  const texto = !temPeca ? 'Nenhuma peça na janela'
    : v.defeito === 'furo_faltante' ? `Furos ${furosOk}/6 · FURO FALTANTE`
    : v.defeito === 'risco' ? 'Furos 6/6 · RISCO DETECTADO' : 'Furos 6/6 · Superfície OK';
  rodape(c, W, H, `Peça #${v.pecaId ?? '-'} · ${texto}`, ok ? '#86efac' : '#fca5a5');
}
