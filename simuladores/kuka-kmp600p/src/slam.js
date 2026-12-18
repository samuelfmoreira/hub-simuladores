'use strict';
// MAPEAMENTO POR SLAM (o "mapa do prédio" que a navegação a laser usa)
//
// No comissionamento de um AMR da KUKA o mapa é feito conduzindo o robô à mão, em modo de manutenção, pelo controle
// remoto com fio (0,2 ou 0,6 m/s), até os scanners a laser terem visto toda a área; depois o mapa é retocado e salvo.
// Aqui é igual: com a KMP em manutenção, os dois scanners (cantos opostos, 270° cada, plano a 170 mm do piso)
// varrem 5 vezes por segundo e vão pintando uma grade de 5 cm: livre, ocupado ou ainda desconhecido.
//
// O que é simplificação (está dito no guia): a pose usada é a verdadeira do simulador (sem deriva de odometria nem
// fechamento de laço), o alcance útil de 10 m é valor de exemplo, e as ferramentas de retoque são didáticas.
const M = require('./mapa');

const RES = 0.05, X0 = -1, Y0 = -1, LARG = 560, ALT = 360;       // grade de 28 x 18 m: o galpão (26 x 16) com 1 m de folga
const ALCANCE = 10, PERIODO = 0.2, RAIOS = 361, ABERTURA = 270 * Math.PI / 180;
const SCANNERS = [{ x: 0.44, y: 0.293, dir: Math.PI / 4 }, { x: -0.44, y: -0.293, dir: -3 * Math.PI / 4 }];
const LIVRE = -6, LIVRE_SOBRE_OCUPADO = -3, BATEU = 40, TETO = 100, OCUPADO_DE = 20, LIVRE_ATE = -6;
const MAX_MAPAS = 6;
const r2 = (v) => Math.round(v * 100) / 100;

class Slam {
  constructor(nucleo, salvos = {}) {
    this.n = nucleo; this.g = null; this.ativo = false; this.versao = 0; this._t = 0; this._ult = null; this._verdade = null;
    this.nome = ''; this.varreduras = 0; this.dist = 0; this.tempo = 0; this.pontos = []; this.cobertura = 0; this.salvoEm = -1;
    this.mapas = Array.isArray(salvos.mapas) ? salvos.mapas.filter((m) => m && m.rle && m.larg === LARG && m.alt === ALT).slice(0, MAX_MAPAS) : [];
    this.usando = this.mapas.some((m) => m.id === salvos.usando) ? salvos.usando : null;
    this._seq = this.mapas.reduce((a, m) => Math.max(a, Number(String(m.id).replace(/\D/g, '')) || 0), 0);
  }

  paraGravar() { return { mapas: this.mapas, usando: this.usando }; }
  cel(x, y) { const i = Math.floor((x - X0) / RES), j = Math.floor((y - Y0) / RES); return i < 0 || j < 0 || i >= LARG || j >= ALT ? -1 : j * LARG + i; }
  /** 0 = desconhecido, 1 = livre, 2 = ocupado */
  estadoDe(v) { return v >= OCUPADO_DE ? 2 : v <= LIVRE_ATE ? 1 : 0; }
  estadoEm(x, y) { const k = this.cel(x, y); return k < 0 || !this.g ? 0 : this.estadoDe(this.g[k]); }

  // ---------------------------------------------------------------- o que o laser pode acertar agora
  _alvos() {
    const P = this.n.planta, a = this.n.amr, S = M.SALA, ret = this.n.fixos.map((c) => c.r), disc = [];
    if (P.porta.pos < 0.93) ret.push([S.divisoria - 0.04, S.portaY0, S.divisoria + 0.04, S.portaY1]);
    for (const r of P.racks) {
      if (r.codigo === a.rack) continue;
      const c = Math.cos(r.th), s = Math.sin(r.th);
      for (const [lx, ly] of [[0.475, 0.475], [0.475, -0.475], [-0.475, 0.475], [-0.475, -0.475]]) disc.push([r.x + lx * c - ly * s, r.y + lx * s + ly * c, 0.03]);
    }
    for (const o of P.obst) for (const p of o.pts) disc.push([p[0], p[1], 0.06]);
    for (const o of P.pessoas) disc.push([o.x, o.y, o.r || 0.22]);
    return { ret, disc };
  }

  _raio(ox, oy, dx, dy, alvos) {
    let d = ALCANCE + 1;
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12);
    for (const r of alvos.ret) {
      const a1 = (r[0] - ox) * ix, a2 = (r[2] - ox) * ix, b1 = (r[1] - oy) * iy, b2 = (r[3] - oy) * iy;
      const tmin = Math.max(Math.min(a1, a2), Math.min(b1, b2)), tmax = Math.min(Math.max(a1, a2), Math.max(b1, b2));
      if (tmax >= Math.max(tmin, 0) && tmin < d) d = Math.max(0, tmin);
    }
    for (const c of alvos.disc) {
      const fx = c[0] - ox, fy = c[1] - oy, tc = fx * dx + fy * dy; if (tc < 0 || tc - c[2] > d) continue;
      const q = fx * fx + fy * fy - tc * tc, rr = c[2] * c[2]; if (q > rr) continue;
      const t = tc - Math.sqrt(rr - q); if (t >= 0 && t < d) d = t;
    }
    return d;
  }

  /** Uma varredura dos dois scanners a partir da pose atual do AMR. */
  varrer() {
    const a = this.n.amr, g = this.g, c = Math.cos(a.th), s = Math.sin(a.th), alvos = this._alvos(), pts = [];
    for (const sc of SCANNERS) {
      const ox = a.x + sc.x * c - sc.y * s, oy = a.y + sc.x * s + sc.y * c;
      for (let k = 0; k < RAIOS; k++) {
        const ang = a.th + sc.dir - ABERTURA / 2 + ABERTURA * k / (RAIOS - 1), dx = Math.cos(ang), dy = Math.sin(ang);
        const d = this._raio(ox, oy, dx, dy, alvos), fim = Math.min(d, ALCANCE);
        for (let r = RES / 2; r < fim - RES * 0.6; r += RES) { const i = this.cel(ox + dx * r, oy + dy * r); if (i >= 0) { const v = g[i] + (g[i] > 0 ? LIVRE_SOBRE_OCUPADO : LIVRE); g[i] = v < -TETO ? -TETO : v; } }
        if (d <= ALCANCE) { const hx = ox + dx * (d + 0.005), hy = oy + dy * (d + 0.005), i = this.cel(hx, hy); if (i >= 0) { const v = g[i] + BATEU; g[i] = v > TETO ? TETO : v; } if (k % 3 === 0) pts.push([r2(hx), r2(hy)]); }
      }
    }
    this.pontos = pts; this.varreduras++; this.versao++;
    if (this.varreduras % 5 === 0) this.cobertura = this._medirCobertura();
  }

  // células do galpão que ficam fora das máquinas: é contra elas que se mede quanto do piso já foi visto
  _mascara() {
    if (this._verdade) return this._verdade;
    const S = M.SALA, m = new Uint8Array(LARG * ALT); let n = 0;
    for (let j = 0; j < ALT; j++) for (let i = 0; i < LARG; i++) {
      const x = X0 + (i + 0.5) * RES, y = Y0 + (j + 0.5) * RES; if (x <= S.x0 || x >= S.x1 || y <= S.y0 || y >= S.y1) continue;
      let dentro = false; for (const c of this.n.fixos) { const r = c.r; if (x > r[0] - 0.03 && x < r[2] + 0.03 && y > r[1] - 0.03 && y < r[3] + 0.03) { dentro = true; break; } }
      if (!dentro) { m[j * LARG + i] = 1; n++; }
    }
    this._verdade = m; this._nVerdade = n; return m;
  }
  _medirCobertura() { if (!this.g) return 0; const m = this._mascara(), g = this.g; let v = 0; for (let k = 0; k < g.length; k++) if (m[k] && g[k] <= LIVRE_ATE) v++; return Math.round(1000 * v / this._nVerdade) / 10; }

  // ---------------------------------------------------------------- passo e comandos
  passo(dt) {
    if (!this.ativo) return;
    const a = this.n.amr;
    if (a.energia !== 'on' || a.modo !== 'MAN') { this.ativo = false; this.pontos = []; this.n._ev('Mapeamento interrompido: a KMP saiu do modo de manutenção.', 'aviso'); return; }
    this.tempo += dt; if (this._ult) this.dist += Math.hypot(a.x - this._ult[0], a.y - this._ult[1]); this._ult = [a.x, a.y];
    this._t += dt; if (this._t >= PERIODO) { this._t -= PERIODO; this.varrer(); }
  }

  comando(c) {
    const ok = (o) => Object.assign({ ok: true }, o), nao = (erro) => ({ ok: false, erro }), a = this.n.amr;
    switch (c.acao) {
      case 'novo': this.g = new Int8Array(LARG * ALT); this.ativo = false; this.nome = ''; this.varreduras = 0; this.dist = 0; this.tempo = 0; this.cobertura = 0; this.pontos = []; this.salvoEm = -1; this.versao++; this.n._ev('Mapa novo: a grade está em branco. Ponha a KMP em manutenção e inicie o mapeamento.'); return ok();
      case 'iniciar':
        if (a.energia !== 'on' || a.modo !== 'MAN') return nao('O mapa é feito em modo de manutenção: gire a chave para MAN, aperte Iniciar e conduza a KMP pelo controle remoto.');
        if (!this.g) this.comando({ acao: 'novo' });
        this.ativo = true; this._t = PERIODO; this._ult = [a.x, a.y]; this.n._ev('Mapeamento por SLAM iniciado: conduza a KMP por toda a área (T1 0,2 m/s ou T2 0,6 m/s).'); return ok();
      case 'parar': if (this.ativo) { this.ativo = false; this.pontos = []; this.cobertura = this._medirCobertura(); this.versao++; this.n._ev(`Mapeamento parado: ${this.cobertura} % do piso visto, ${this.dist.toFixed(1)} m percorridos.`); } return ok();
      case 'salvar': {
        if (!this.g) return nao('não há mapa para salvar');
        if (this.ativo) return nao('pare o mapeamento antes de salvar');
        const nome = String(c.nome || '').trim().slice(0, 30) || `Mapa ${this._seq + 1}`;
        this.cobertura = this._medirCobertura();
        let m = this.mapas.find((k) => k.nome === nome);
        if (!m) { if (this.mapas.length >= MAX_MAPAS) return nao(`limite de ${MAX_MAPAS} mapas: apague um antes`); m = { id: `m${++this._seq}`, nome }; this.mapas.push(m); }
        Object.assign(m, { rle: this.rle(), larg: LARG, alt: ALT, res: RES, x0: X0, y0: Y0, cobertura: this.cobertura, dist: r2(this.dist), tempo: Math.round(this.tempo) });
        this.nome = nome; this.salvoEm = this.versao; this.n._ev(`Mapa "${nome}" salvo: ${this.cobertura} % do piso.`); this.n._gravar(); return ok({ id: m.id });
      }
      case 'abrir': {
        const m = this.mapas.find((k) => k.id === c.id); if (!m) return nao('mapa não encontrado');
        if (this.ativo) return nao('pare o mapeamento antes de abrir outro mapa');
        this.g = Slam.deRle(m.rle); this.nome = m.nome; this.varreduras = 0; this.dist = m.dist || 0; this.tempo = m.tempo || 0; this.pontos = []; this.cobertura = this._medirCobertura(); this.versao++; this.salvoEm = this.versao; return ok();
      }
      case 'apagar': {
        const i = this.mapas.findIndex((k) => k.id === c.id); if (i < 0) return nao('mapa não encontrado');
        const [m] = this.mapas.splice(i, 1); if (this.usando === m.id) this.usando = null; this.n._ev(`Mapa "${m.nome}" apagado.`); this.n._gravar(); return ok();
      }
      case 'retocar': {                              // ferramentas de retoque: borracha (vira piso livre), parede e "não visto"
        if (!this.g) return nao('não há mapa aberto'); if (this.ativo) return nao('pare o mapeamento antes de retocar');
        const x = Number(c.x), y = Number(c.y), r = Math.max(0.05, Math.min(1, Number(c.r) || 0.15)), val = c.v === 'parede' ? TETO : c.v === 'desconhecido' ? 0 : -50;
        if (!isFinite(x) || !isFinite(y)) return nao('posição inválida');
        for (let yy = y - r; yy <= y + r + 1e-9; yy += RES) for (let xx = x - r; xx <= x + r + 1e-9; xx += RES) if (Math.hypot(xx - x, yy - y) <= r + 1e-9) { const k = this.cel(xx, yy); if (k >= 0) this.g[k] = val; }
        this.versao++; return ok();
      }
      default: return nao('ação de mapa desconhecida');
    }
  }

  // ---------------------------------------------------------------- transporte: 3 estados em carreiras (2 bits de estado + 6 de comprimento), em base64
  rle() {
    const g = this.g, out = []; let e = this.estadoDe(g[0]), n = 1;
    for (let k = 1; k < g.length; k++) { const x = this.estadoDe(g[k]); if (x === e && n < 64) n++; else { out.push((e << 6) | (n - 1)); e = x; n = 1; } }
    out.push((e << 6) | (n - 1)); return Buffer.from(out).toString('base64');
  }
  static deRle(b64) {
    const g = new Int8Array(LARG * ALT), b = Buffer.from(b64, 'base64'); let k = 0;
    for (const v of b) { const e = v >> 6, n = (v & 63) + 1, val = e === 2 ? TETO : e === 1 ? -50 : 0; for (let i = 0; i < n && k < g.length; i++) g[k++] = val; }
    return g;
  }

  retrato() {
    return { ativo: this.ativo, aberto: !!this.g, versao: this.versao, nome: this.nome, salvo: !!this.g && this.salvoEm === this.versao, cobertura: this.cobertura, varreduras: this.varreduras, dist: r2(this.dist), tempo: Math.round(this.tempo),
      pontos: this.ativo ? this.pontos : [], mapas: this.mapas.map((m) => ({ id: m.id, nome: m.nome, cobertura: m.cobertura, dist: m.dist, tempo: m.tempo })), usando: this.usando,
      grade: { larg: LARG, alt: ALT, res: RES, x0: X0, y0: Y0 }, alcance: ALCANCE };
  }
}
module.exports = { Slam, GRADE: { RES, X0, Y0, LARG, ALT }, ALCANCE, SCANNERS };
