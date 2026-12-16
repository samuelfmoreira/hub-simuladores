'use strict';
/**
 * Colisão dos objetos móveis (corpo de prova e carrinho) com o que ocupa o piso e entre si, em mm, nas coordenadas do
 * scanner (x à direita, y para a frente). Usado pelo servidor (src/mundo.js) e pela tela (arrasto no 3D): uma regra só.
 * Aqui valem as PEGADAS no piso (o carrinho bate na coluna inteira), não o corte fino que o laser enxerga.
 */
(function (raiz, fab) { if (typeof module === 'object' && module.exports) module.exports = fab(); else raiz.SZV_COLISAO = fab(); })(typeof self !== 'undefined' ? self : this, function () {
  const ret = (x1, y1, x2, y2) => ({ x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2) });
  // o que ocupa o piso na área onde os móveis andam
  const OBSTACULOS = [
    Object.assign(ret(-2700, 700, -1900, 1100), { id: 'coluna de comando' }),
    Object.assign(ret(3600, 3600, 4000, 4000), { id: 'coluna de aço' }),
    Object.assign(ret(-4500, 4300, -3300, 5300), { id: 'palete' }),
    Object.assign(ret(-1660, -3300, 1660, 60), { id: 'célula (mesa, cerca e SZ-V)' }),
    Object.assign(ret(-2340, -1120, -1760, -380), { id: 'controlador do robô' }),
    Object.assign(ret(1660, -3010, 3320, -2490), { id: 'esteira de saída' }),
  ];
  const GALPAO = ret(-6000, -3600, 6000, 7000);                 // paredes
  // pegada de cada móvel: o corpo de prova tem base de aço Ø250; o carrinho, plataforma 700 x 500 com alça
  // a pessoa do modo "Andar" ocupa um círculo de 500 mm (ombros); ela não é um móvel gravado, só usa a mesma regra para não atravessar nada
  const FORMAS = { peca: { tipo: 'circulo', r: 125 }, carro: { tipo: 'ret', w: 720, h: 520 }, pessoa: { tipo: 'circulo', r: 250 } };
  const FOLGA = 5;
  const caixaDe = (id, x, y) => { const f = FORMAS[id]; return f.tipo === 'circulo' ? ret(x - f.r, y - f.r, x + f.r, y + f.r) : ret(x - f.w / 2, y - f.h / 2, x + f.w / 2, y + f.h / 2); };
  const circuloRet = (cx, cy, r, b) => { const dx = cx - Math.max(b.x1, Math.min(cx, b.x2)), dy = cy - Math.max(b.y1, Math.min(cy, b.y2)); return dx * dx + dy * dy < r * r; };
  const retRet = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  function toca(id, x, y, alvo) {                                // alvo: retângulo fixo
    const f = FORMAS[id];
    return f.tipo === 'circulo' ? circuloRet(x, y, f.r + FOLGA, alvo) : retRet(ret(x - f.w / 2 - FOLGA, y - f.h / 2 - FOLGA, x + f.w / 2 + FOLGA, y + f.h / 2 + FOLGA), alvo);
  }
  // outros = { id: [x, y] } dos demais móveis. Devolve o nome do que impede, ou null se a posição está livre.
  function impedimento(id, x, y, outros) {
    if (!FORMAS[id]) return 'objeto desconhecido';
    const c = caixaDe(id, x, y);
    if (c.x1 < GALPAO.x1 || c.x2 > GALPAO.x2 || c.y1 < GALPAO.y1 || c.y2 > GALPAO.y2) return 'parede';
    for (const o of OBSTACULOS) if (toca(id, x, y, o)) return o.id;
    for (const k of Object.keys(outros || {})) {
      if (k === id || !FORMAS[k] || !outros[k]) continue;
      const [ox, oy] = outros[k], fa = FORMAS[id], fb = FORMAS[k];
      let bate;
      if (fa.tipo === 'circulo' && fb.tipo === 'circulo') bate = Math.hypot(x - ox, y - oy) < fa.r + fb.r + FOLGA;
      else if (fa.tipo === 'circulo') bate = circuloRet(x, y, fa.r + FOLGA, caixaDe(k, ox, oy));
      else if (fb.tipo === 'circulo') bate = circuloRet(ox, oy, fb.r + FOLGA, c);
      else bate = retRet(ret(c.x1 - FOLGA, c.y1 - FOLGA, c.x2 + FOLGA, c.y2 + FOLGA), caixaDe(k, ox, oy));
      if (bate) return k === 'carro' ? 'carrinho' : 'corpo de prova';
    }
    return null;
  }
  const livre = (id, x, y, outros) => impedimento(id, x, y, outros) === null;
  // Arrasto de [x0, y0] até [x1, y1]: anda em passos de 10 mm; ao bater, desliza no eixo que estiver livre. Devolve onde parou.
  function arrastar(id, de, para, outros) {
    let x = de[0], y = de[1];
    if (!livre(id, x, y, outros)) return livre(id, para[0], para[1], outros) ? [para[0], para[1]] : [x, y];   // estava preso (dado antigo): só sai para um lugar livre
    const dist = Math.hypot(para[0] - x, para[1] - y), n = Math.max(1, Math.ceil(dist / 10)), dx = (para[0] - x) / n, dy = (para[1] - y) / n;
    // só devolve posições inteiras (mm) já conferidas como livres: arredondar no fim poderia entrar décimos de mm na folga
    let seguro = [Math.round(de[0]), Math.round(de[1])];
    for (let i = 0; i < n; i++) {
      if (livre(id, x + dx, y + dy, outros)) { x += dx; y += dy; }
      else if (dx && livre(id, x + dx, y, outros)) x += dx;
      else if (dy && livre(id, x, y + dy, outros)) y += dy;
      else continue;
      const rx = Math.round(x), ry = Math.round(y); if (livre(id, rx, ry, outros)) seguro = [rx, ry];
    }
    return seguro;
  }
  // Coluna de comando CC-01 e as botoeiras da porta (mm, eixos do scanner; z = altura do piso). Uma fonte só para o desenho 3D
  // (processo3d.js), para a mira de quem está de óculos (vr.js) e para a conferência do servidor (server.js).
  // porta = y da face da porta, que é o lado do operador. r = raio em que a mira do óculos vale para o botão.
  const COLUNA = { x: -2300, y: 900, porta: 1112.5 };
  const BOTOEIRAS = {
    partida: { x: -2120, z: 1480, r: 50, nome: 'PARTIDA' },
    parada: { x: -2240, z: 1480, r: 50, nome: 'PARADA' },
    reset: { x: -2360, z: 1480, r: 50, nome: 'RESET' },
    emerg: { x: -2500, z: 1300, r: 62, nome: 'EMERGÊNCIA' },
  };
  const ALCANCE_BOTAO = 1300;          // até onde o braço alcança: distância no piso, dos olhos até o botão
  // Quem está com os olhos em (x, y) alcança o botão? Tem de estar do lado da porta e a no máximo ALCANCE_BOTAO (folga em mm, para o servidor).
  function alcancaBotao(id, x, y, folga) {
    const b = BOTOEIRAS[id]; if (!b || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    return y > COLUNA.porta + 100 && Math.hypot(x - b.x, y - COLUNA.porta) <= ALCANCE_BOTAO + (folga || 0);
  }
  return { OBSTACULOS, GALPAO, FORMAS, impedimento, livre, arrastar, COLUNA, BOTOEIRAS, ALCANCE_BOTAO, alcancaBotao };
});
