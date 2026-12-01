/* SZ-V: tabelas do manual, geometria das zonas e configuração.
 * Arquivo único usado pelos DOIS lados: o servidor (require) e a tela (<script>, vira window.SZV).
 * Fonte: Keyence SZ-V Series User's Manual K60GB (cap. 5, 6, 8 e 10).
 *
 * Sistema de coordenadas do scanner (igual ao canvas do SZ-V Configurator):
 *   origem = origem da zona de proteção; x para a direita; y para a frente (mm).
 *   ângulo 0° = direita, 90° = frente, 180° = esquerda; ângulo detectável 190° (-5° a 185°).
 * Uma zona é guardada como PERFIL RADIAL: para cada feixe (passo 0,25°), a distância máxima da zona (mm).
 * É assim que o scanner a usa e é o que garante a regra do Configurator: toda figura é unida à origem.
 */
(function (raiz, fab) { if (typeof module === 'object' && module.exports) module.exports = fab(); else raiz.SZV = fab(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ------------------------------------------------------------------ feixes
  const ANG_MIN = -5.2, ANG_MAX = 185.2, PASSO_ANG = 0.2;
  const N = Math.round((ANG_MAX - ANG_MIN) / PASSO_ANG) + 1;          // 953 feixes (0 a 952)
  const COS = new Float64Array(N), SEN = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (ANG_MIN + i * PASSO_ANG) * Math.PI / 180; COS[i] = Math.cos(a); SEN[i] = Math.sin(a); }
  const angulo = (i) => ANG_MIN + i * PASSO_ANG;
  const indice = (graus) => Math.round((graus - ANG_MIN) / PASSO_ANG);
  const R_LIMITADA = 93.5;            // zona de capacidade de detecção limitada (mm)
  const ALCANCE_MAX = 60000;          // distância máxima de medição (mm)

  // ------------------------------------------------------------------ tabelas do manual (5-3, 5-4, 10-2)
  const MODELO = 'SZ-V32N';
  const OBJ_MIN = [20, 30, 40, 50, 70, 150];
  const MAX_PROT = { standard: { 20: 1600, 30: 2900, 40: 4300, 50: 5600, 70: 8400, 150: 8400 },
                     highspeed: { 20: 1100, 30: 2000, 40: 2900, 50: 3800, 70: 5700, 150: 5700 } };
  const MAX_AVISO = { standard: { 20: 21000, 30: 23000, 40: 24000, 50: 25000, 70: 26000, 150: 26000 },
                      highspeed: { 20: 15000, 30: 18000, 40: 20000, 50: 21000, 70: 23000, 150: 23000 } };
  const PERIODO = { standard: { A: 80, B: 84, C: 88 }, highspeed: { A: 40, B: 42, C: 44 } };   // ms por varredura
  const respostas = (modo, ciclo) => { const p = PERIODO[modo][ciclo]; const r = []; for (let n = 2; n <= 16; n++) r.push(n * p); return r; };
  const ACRESC_OFF_ON = 150;          // tempo de resposta OFF→ON = ON→OFF + 150 ms
  const INTERLOCK = ['Automatic / Automatic', 'Manual / Automatic', 'Manual / Manual'];
  const EDM_TEMPOS = [0.15, 0.3, 0.6, 3];
  const TRANS_BANCO = [0.02, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
  const PULSOS = [20, 40, 60, 80, 100, 200, 300];
  const AUX_FUNCOES = [
    { id: 'none', nome: 'Not used' },
    { id: 'error', nome: 'Error output' },
    { id: 'alert', nome: 'Alert output' },
    { id: 'erroralert', nome: 'Error or alert output' },
    { id: 'ossd', nome: 'OSSD state output' },
    { id: 'protdet', nome: 'Detection in the protection zone output' },
    { id: 'warndet', nome: 'Detection in the warning zone output' },
    { id: 'irr', nome: 'Interlock-reset-ready output' },
    { id: 'normal', nome: 'Transition to normal operation output' },
  ];
  // Fios do SZ-V32N (4-2, padrões 1 e 3) — Input1..Input10, AUX1..AUX4
  const FIOS = [
    { id: 'p24', cor: 'Brown', cores: ['#7a4a22'], fixo: '+24 V' },
    { id: 'p0', cor: 'Blue', cores: ['#2457c5'], fixo: '0 V' },
    { id: 'ossd1', cor: 'Black', cores: ['#111'], fixo: 'OSSD 1' },
    { id: 'ossd2', cor: 'White', cores: ['#f4f4f4'], fixo: 'OSSD 2' },
    { id: 'aux1', cor: 'Gray', cores: ['#8c8c8c'], saida: 1 },
    { id: 'aux2', cor: 'Gray / Black', cores: ['#8c8c8c', '#111'], saida: 2 },
    { id: 'in1', cor: 'Yellow', cores: ['#f3d21c'], entrada: 1 },
    { id: 'in2', cor: 'Red', cores: ['#d42a20'], entrada: 2 },
    { id: 'in3', cor: 'Light blue', cores: ['#46c8ef'], entrada: 3 },
    { id: 'in4', cor: 'Light blue / Black', cores: ['#46c8ef', '#111'], entrada: 4 },
    { id: 'in5', cor: 'Yellow / Black', cores: ['#f3d21c', '#111'], entrada: 5 },
    { id: 'in6', cor: 'Red / Black', cores: ['#d42a20', '#111'], entrada: 6 },
    { id: 'in7', cor: 'Orange', cores: ['#f08a1c'], entrada: 7 },
    { id: 'in8', cor: 'Orange / Black', cores: ['#f08a1c', '#111'], entrada: 8 },
    { id: 'in9', cor: 'Pink', cores: ['#f39ac0'], entrada: 9 },
    { id: 'in10', cor: 'Pink / Black', cores: ['#f39ac0', '#111'], entrada: 10 },
    { id: 'aux3', cor: 'Green', cores: ['#23a043'], saida: 3 },
    { id: 'aux4', cor: 'Green / Black', cores: ['#23a043', '#111'], saida: 4 },
  ];
  // entradas de banco do SZ-V32N, padrão (3): Input3=A, 4=a, 5=D, 6=d, 7=B, 8=b, 9=C, 10=c
  const ENTRADA_BANCO = { A: 3, a: 4, D: 5, d: 6, B: 7, b: 8, C: 9, c: 10 };
  const BANCOS_MAX = { single: 8, binary: 16 };

  function funcaoEntrada(cfg, n) {
    if (n === 1) return cfg && cfg.adv.laserOff ? 'Reset input or Laser OFF input' : 'Reset input';
    if (n === 2) return 'EDM input';
    if (cfg && cfg.adv.bank) { for (const k in ENTRADA_BANCO) if (ENTRADA_BANCO[k] === n) { if (cfg.adv.bankMetodo === 'single' && 'ABCDabcd'.indexOf(k) >= 0) return `Bank input ${k}`; if (cfg.adv.bankMetodo === 'binary') return `Bank input ${k}`; } }
    return 'Not used';
  }
  // quantas entradas de banco o número de bancos usa (6-1)
  function entradasBancoUsadas(metodo, nb) {
    if (metodo === 'single') return ['A', 'a', 'B', 'b', 'C', 'c', 'D', 'd'].slice(0, nb);
    if (nb <= 2) return ['A', 'a'];
    if (nb <= 4) return ['A', 'a', 'B', 'b'];
    if (nb <= 8) return ['A', 'a', 'B', 'b', 'C', 'c'];
    return ['A', 'a', 'B', 'b', 'C', 'c', 'D', 'd'];
  }
  // decodifica o banco pelas entradas (tabelas 6-1). Retorna número do banco ou -1 (combinação inválida)
  function decodificarBanco(metodo, nb, ent) {
    const v = (k) => !!ent[ENTRADA_BANCO[k]];
    const usadas = entradasBancoUsadas(metodo, nb);
    if (metodo === 'single') {
      const on = usadas.filter(v);
      if (on.length !== 1) return -1;
      // não usadas precisam estar desligadas (isoladas)
      return usadas.indexOf(on[0]);
    }
    let b = 0, bit = 0;
    for (const L of ['A', 'B', 'C', 'D']) {
      if (usadas.indexOf(L) < 0) break;
      const up = v(L), lo = v(L.toLowerCase());
      if (up === lo) return -1;                     // a, b, c, d são o inverso de A, B, C, D
      if (up) b |= (1 << bit); bit++;
    }
    return b < nb ? b : -1;
  }

  // ------------------------------------------------------------------ CRC (Configuration Code de 4 dígitos)
  function crc16(txt) {
    let c = 0xFFFF;
    for (let i = 0; i < txt.length; i++) {
      c ^= txt.charCodeAt(i) & 0xFF;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (c >>> 1) ^ 0xA001 : c >>> 1;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }
  function codigoConfig(cfg) {
    if (!cfg) return '----';
    const c = JSON.parse(JSON.stringify(cfg)); delete c.detalhes; delete c.props;   // propriedades não entram no código
    return crc16(JSON.stringify(c));
  }

  // ------------------------------------------------------------------ configuração
  const zonaVazia = () => new Array(N).fill(0);
  const bancoVazio = () => ({ nota: '', zonas: { protA: zonaVazia(), warnA: zonaVazia(), warnB: zonaVazia() } });
  function configPadrao() {
    return {
      modelo: MODELO, heads: 1,
      props: { dept: '', resp: '', coment: '' },
      pnp: null,                                    // Not configured (obrigatório escolher)
      interlock: 0, onDelay: { en: false, s: 2 }, edm: { en: false, t: 0.3 },
      prot: { modo: 'standard', obj: 70, ciclo: 'A', resp: 320 },
      warn: { obj: 70, resp: 320 },
      adv: { ref: false, bank: false, bankMetodo: 'single', bankN: 2, bankTrans: 0.1, warnB: false, laserOff: false, mi: '5 s' },
      aux: ['none', 'none', 'none', 'none'],
      stateInfo: { en: false, pulso: 20 },
      display: { economia: false, blur: false },
      hist: { modo: 'single', ordem: 'last' },
      com: { proto: 'udp', endian: 'little', filtro: false, aplicar: false, ipModo: 'static', ip: [0, 0, 0, 0], mask: [255, 255, 255, 0], gw: [0, 0, 0, 0], nome: '' },
      bancos: [bancoVazio()],
    };
  }
  function nBancos(cfg) { return cfg.adv.bank ? cfg.adv.bankN : 1; }
  function ajustarBancos(cfg) {
    const n = nBancos(cfg);
    while (cfg.bancos.length < n) cfg.bancos.push(bancoVazio());
    if (cfg.bancos.length > n) cfg.bancos.length = n;
  }
  const rmaxProt = (cfg) => MAX_PROT[cfg.prot.modo][cfg.prot.obj];
  const rmaxAviso = (cfg) => MAX_AVISO[cfg.prot.modo][cfg.warn.obj];
  const zonasUsadas = (cfg) => cfg.adv.warnB ? ['protA', 'warnA', 'warnB'] : ['protA', 'warnA'];

  // Motivos pelos quais o Configurator recusa a transferência (8-5 passo 6)
  function validar(cfg) {
    const e = [];
    if (!cfg) return ['No configuration.'];
    if (cfg.modelo !== MODELO) e.push('The set model and the connected SZ-V do not match.');
    if (cfg.pnp !== 'PNP' && cfg.pnp !== 'NPN') e.push('PNP/NPN selection is mandatory.');
    if (cfg.heads !== 1) e.push('The number of set scanner heads and the number of connected SZ-V scanner heads do not match.');
    ajustarBancos(cfg);
    cfg.bancos.forEach((b, i) => {
      if (!b.zonas.protA.some((r) => r > 0)) e.push(`Bank${i} Head1: the protection zone is empty.`);
      if (Math.max(...b.zonas.protA) > rmaxProt(cfg) + 0.5) e.push(`Bank${i} Head1: protection zone exceeds the configurable area.`);
      for (const z of ['warnA', 'warnB']) if (Math.max(...b.zonas[z]) > rmaxAviso(cfg) + 0.5) e.push(`Bank${i} Head1: warning zone exceeds the configurable area.`);
    });
    if (cfg.aux.indexOf('irr') >= 0 && cfg.interlock === 0) e.push('Interlock-reset-ready output cannot be used with "Automatic / Automatic".');
    return e;
  }

  // ------------------------------------------------------------------ geometria
  // Interseções do feixe i com uma figura. Retorna [tPerto, tLonge] ou null. tPerto = 0 se a origem está dentro.
  function pontoNoPoligono(px, py, pts) {
    let d = false;
    for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
      const [xa, ya] = pts[a], [xb, yb] = pts[b];
      if ((ya > py) !== (yb > py) && px < (xb - xa) * (py - ya) / (yb - ya) + xa) d = !d;
    }
    return d;
  }
  function raioSegmento(cx, cy, x1, y1, x2, y2) {   // feixe da origem (cx,cy direção unitária) × segmento → t ou -1
    const ex = x2 - x1, ey = y2 - y1;
    const den = cx * ey - cy * ex;
    if (Math.abs(den) < 1e-12) return -1;
    const t = (x1 * ey - y1 * ex) / den;
    const u = (x1 * cy - y1 * cx) / den;
    if (t <= 0 || u < 0 || u > 1) return -1;
    return t;
  }
  function intersecao(i, f) {
    const cx = COS[i], cy = SEN[i];
    if (f.tipo === 'circulo') {
      const [ox, oy] = f.c, r = f.r;
      const b = cx * ox + cy * oy, c = ox * ox + oy * oy - r * r, disc = b * b - c;
      if (disc < 0) return null;
      const s = Math.sqrt(disc), t1 = b - s, t2 = b + s;
      if (t2 <= 0) return null;
      return [Math.max(0, t1), t2];
    }
    const pts = f.pts; let tn = Infinity, tl = -1;
    for (let a = 0; a < pts.length; a++) {
      const p = pts[a], q = pts[(a + 1) % pts.length];
      const t = raioSegmento(cx, cy, p[0], p[1], q[0], q[1]);
      if (t > 0) { if (t < tn) tn = t; if (t > tl) tl = t; }
    }
    const dentro = pontoNoPoligono(0, 0, pts);
    if (tl < 0) return dentro ? [0, 0] : null;
    return [dentro ? 0 : tn, tl];
  }
  // op 'add': une a figura (e a área entre ela e a origem); 'del': corta a figura (e o que fica atrás dela)
  function aplicarFigura(perfil, f, op, rmax) {
    const novo = perfil.slice();
    for (let i = 0; i < N; i++) {
      const it = intersecao(i, f);
      if (!it) continue;
      if (op === 'add') novo[i] = Math.max(novo[i], Math.min(Math.round(it[1]), rmax));
      else novo[i] = Math.min(novo[i], Math.round(it[0]));
    }
    return novo;
  }
  // figuras do Configurator
  const fig = {
    segmento: (p1, p2) => ({ tipo: 'poli', pts: [[0, 0], p1, p2] }),
    retangulo: (p1, p2) => ({ tipo: 'poli', pts: [[p1[0], p1[1]], [p2[0], p1[1]], [p2[0], p2[1]], [p1[0], p2[1]]] }),
    poligono: (pts) => ({ tipo: 'poli', pts }),
    circulo: (c, r) => ({ tipo: 'circulo', c, r }),
    setor: (p1, p2, angInterno) => {       // aresta p1-p2 e ângulo interno (graus) no vértice p1
      const pts = [p1]; const r = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); const a0 = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const n = 24; for (let k = 0; k <= n; k++) { const a = a0 + (angInterno * Math.PI / 180) * k / n; pts.push([p1[0] + r * Math.cos(a), p1[1] + r * Math.sin(a)]); }
      return { tipo: 'poli', pts };
    },
  };
  // contorno da zona para desenhar: lista de [x,y] começando e terminando na origem
  function contorno(perfil) {
    const pts = [[0, 0]];
    for (let i = 0; i < N; i++) { const r = perfil[i]; pts.push(r > 0 ? [r * COS[i], r * SEN[i]] : [0, 0]); }
    pts.push([0, 0]);
    return pts;
  }
  // vértices "de usuário" (quinas) para mostrar os quadradinhos azuis do Configurator
  function vertices(perfil) { return verticesIdx(perfil).map((v) => v.p); }
  // o mesmo, com o índice do feixe de cada quina: [{ i, p: [x, y] }], em ordem de ângulo
  function verticesIdx(perfil) {
    // quinas: onde a direção do contorno muda mais de ~10° (olhando 3 feixes para cada lado) ou onde a zona começa/termina
    const P = (i) => [perfil[i] * COS[i], perfil[i] * SEN[i]];
    const cand = [];
    for (let i = 0; i < N; i++) {
      const r = perfil[i]; if (r <= 0) continue;
      const ra = i > 0 ? perfil[i - 1] : 0, rb = i < N - 1 ? perfil[i + 1] : 0;
      if (ra === 0 || rb === 0) { cand.push({ i, p: P(i), forca: 9 }); continue; }
      // base de comparação de pelo menos ~30 mm de contorno: perto do scanner os feixes ficam a poucos mm um do outro e o
      // arredondamento de 1 mm das distâncias faria uma reta parecer ter quina
      const k = Math.max(3, Math.min(15, Math.ceil(30 / (r * PASSO_ANG * Math.PI / 180)))), ia = Math.max(0, i - k), ib = Math.min(N - 1, i + k);
      if (!perfil[ia] || !perfil[ib]) continue;
      const [xa, ya] = P(ia), [x, y] = P(i), [xb, yb] = P(ib);
      const a1 = Math.atan2(y - ya, x - xa), a2 = Math.atan2(yb - y, xb - x);
      let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > 0.17) cand.push({ i, p: [x, y], forca: d });
    }
    // agrupa candidatos vizinhos e fica com o mais forte de cada grupo
    const v = []; let grupo = [];
    const fecha = () => { if (grupo.length) { grupo.sort((a, b) => b.forca - a.forca); v.push({ i: grupo[0].i, p: grupo[0].p }); } grupo = []; };
    for (const c of cand) { if (grupo.length && c.i - grupo[grupo.length - 1].i > 4) fecha(); grupo.push(c); }
    fecha();
    return v;
  }
  // índice do feixe que aponta para o ponto (x, y); atrás do scanner fica no feixe da ponta mais próxima
  function indiceDoPonto(x, y) {
    let g = Math.atan2(y, x) * 180 / Math.PI; if (g < -90) g += 360;
    return Math.max(0, Math.min(N - 1, indice(g)));
  }
  // Edição por ponto ("Point selection" / "Add points" do Configurator). vs = verticesIdx(perfil), k = posição do ponto em vs,
  // V = nova posição [x, y] em mm, ou null para apagar o ponto. Só o trecho entre os pontos vizinhos é recalculado
  // (triângulos origem–vizinho–ponto), então o resto da zona, inclusive arcos, fica como estava.
  function editarPonto(perfil, vs, k, V, rmax) {
    const cur = vs[k]; if (!cur) return perfil.slice();
    const cheio = (a, b) => { for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (!(perfil[i] > 0)) return false; return true; };
    const A = k > 0 && cheio(vs[k - 1].i, cur.i) ? vs[k - 1] : null;                    // vizinhos só se estiverem no mesmo trecho contínuo da zona
    const B = k < vs.length - 1 && cheio(cur.i, vs[k + 1].i) ? vs[k + 1] : null;
    const pts = [[0, 0]]; if (A) pts.push(A.p); if (V) pts.push([V[0], V[1]]); if (B) pts.push(B.p);
    if (pts.length < 3) return perfil.slice();                                            // ponto isolado, ou apagar uma ponta: nada a fazer
    const f = fig.poligono(pts), novo = perfil.slice();
    const iv = V ? indiceDoPonto(V[0], V[1]) : cur.i;
    const dLo = A ? A.i + 1 : cur.i, dHi = B ? B.i - 1 : cur.i;                           // trecho que pertence a este ponto
    const lo = Math.max(0, Math.min(dLo, iv)), hi = Math.min(N - 1, Math.max(dHi, iv));
    for (let i = lo; i <= hi; i++) {
      const it = intersecao(i, f), r = it ? Math.min(Math.round(it[1]), rmax) : 0;
      novo[i] = i >= dLo && i <= dHi ? r : Math.max(perfil[i], r);                        // fora do trecho (ponto puxado além do vizinho): só soma
    }
    return novo;
  }
  const temZona = (p) => p.some((r) => r > 0);

  // XML do Configurator (8-6 "XML File")
  function paraXML(cfg) {
    const L = ['<?xml version="1.0" encoding="utf-8"?>', '<configuration unit="mm" coordinate="Cartesian" version="1.0">', '  <head number="1">'];
    const tipos = { protA: 'ProtectionA', warnA: 'WarningA', warnB: 'WarningB' };
    cfg.bancos.forEach((b, n) => {
      L.push(`    <bank number="${n}">`);
      for (const z of zonasUsadas(cfg)) {
        L.push(`      <zone type="${tipos[z]}">`);
        if (temZona(b.zonas[z])) { L.push('        <userPoint x="0" y="0" />'); for (const [x, y] of vertices(b.zonas[z])) L.push(`        <userPoint x="${Math.round(x)}" y="${Math.round(y)}" />`); }
        L.push('      </zone>');
      }
      L.push('    </bank>');
    });
    L.push('  </head>', '</configuration>');
    return L.join('\r\n');
  }
  function deXML(txt, cfg) {
    const tipos = { ProtectionA: 'protA', WarningA: 'warnA', WarningB: 'warnB' };
    const bancos = [...txt.matchAll(/<bank\s+number="(\d+)"\s*>([\s\S]*?)<\/bank>/g)];
    let lidos = 0;
    for (const [, nb, corpo] of bancos) {
      const n = Number(nb); if (n >= cfg.bancos.length) continue;
      for (const [, tipo, zc] of corpo.matchAll(/<zone\s+type="(\w+)"\s*>([\s\S]*?)<\/zone>/g)) {
        const z = tipos[tipo]; if (!z) continue;
        const pts = [...zc.matchAll(/<userPoint\s+x="(-?[\d.]+)"\s+y="(-?[\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
        const rmax = z === 'protA' ? rmaxProt(cfg) : rmaxAviso(cfg);
        cfg.bancos[n].zonas[z] = pts.length >= 3 ? aplicarFigura(zonaVazia(), fig.poligono(pts), 'add', rmax) : zonaVazia();
        lidos++;
      }
    }
    return lidos;
  }

  // ------------------------------------------------------------------ arquivo de exemplo (célula de robô do simulador)
  function configExemplo() {
    const c = configPadrao();
    c.props = { dept: 'Célula de robô 01 - posto de carga', resp: 'Professor Samuel', coment: 'Exemplo didático do simulador (zona de proteção 3,0 x 1,6 m).' };
    c.pnp = 'PNP'; c.interlock = 2; c.edm.en = true; c.edm.t = 0.3;
    c.prot.resp = 160; c.warn.resp = 320;
    c.aux = ['ossd', 'erroralert', 'warndet', 'irr'];
    const z = c.bancos[0].zonas;
    z.protA = aplicarFigura(zonaVazia(), fig.retangulo([-1500, -140], [1500, 1600]), 'add', rmaxProt(c));
    z.warnA = aplicarFigura(zonaVazia(), fig.retangulo([-1750, -150], [2600, 2900]), 'add', rmaxAviso(c));
    return c;
  }

  return {
    ANG_MIN, ANG_MAX, PASSO_ANG, N, COS, SEN, angulo, indice, R_LIMITADA, ALCANCE_MAX,
    MODELO, OBJ_MIN, MAX_PROT, MAX_AVISO, PERIODO, respostas, ACRESC_OFF_ON, INTERLOCK, EDM_TEMPOS, TRANS_BANCO, PULSOS,
    AUX_FUNCOES, FIOS, ENTRADA_BANCO, BANCOS_MAX, funcaoEntrada, entradasBancoUsadas, decodificarBanco,
    crc16, codigoConfig, zonaVazia, bancoVazio, configPadrao, configExemplo, nBancos, ajustarBancos, rmaxProt, rmaxAviso, zonasUsadas, validar,
    intersecao, aplicarFigura, fig, contorno, vertices, verticesIdx, indiceDoPonto, editarPonto, temZona, pontoNoPoligono, paraXML, deXML,
  };
});
