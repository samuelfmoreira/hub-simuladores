'use strict';
/**
 * A célula em volta do robô (mm, coordenadas World do robô; Z = 0 é a mesa onde o robô está fixado):
 * esteira de entrada com batente e sensor B1, garra de vácuo com vacuostato, esteira de saída com 3 pistas e
 * sensores B2/B3, caixa de descarte, porta com chave de segurança, botoeiras e coluna luminosa do painel do CLP.
 */
const G = {
  peca: { lado: 40, alt: 20, massa: 0.2 },
  ent: { x0: -470, x1: 196, y: -230, larg: 96, z: 50, vel: 120, xPara: 150, passo: 58, xNasce: -445 },
  sai: { x0: 232, x1: 720, y: 0, larg: 236, z: 50, vel: 110, xPlace: 290, pistas: [-70, 0, 70], xB3: 690 },
  desc: { x: 40, y: 250, lado: 120, alt: 70 },
  ferramenta: 60,                       // comprimento da garra de vácuo (TOOL)
};
const dentro = (x, y, r) => x >= r.x0 && x <= r.x1 && Math.abs(y - r.y) <= r.larg / 2;

class Celula {
  constructor() { this.falha = { ar: false, q1: false, q2: false, b1: false }; this.pAr = 0.55; this.vel1 = 1; this.vel2 = 1; this.reinicia(); }
  reinicia() {
    this.ent = []; this.sai = []; this.mesa = [];       // peças: { id, x, y, z (base), rot }
    this.presa = null; this.tVac = 0; this.vacuo = false;
    this.cont = { pecas: 0, descarte: 0, caidas: 0, pista: [0, 0, 0] };
    this.m1 = false; this.m2 = false; this.luz = { v: false, a: false, r: false };
    this.painel = { s1: false, s2: false, s3: false, s0: false, sel: 1, porta: true };
    this.alimenta = true; this.id = 1; this.b1 = this.b2 = this.b3 = false;
    this.ent.push({ id: this.id++, x: G.ent.xPara, y: G.ent.y, z: G.ent.z, rot: 0 });
    this.ent.push({ id: this.id++, x: G.ent.xPara - G.ent.passo * 3, y: G.ent.y, z: G.ent.z, rot: 0 });
  }
  /** altura da superfície em (x, y), contando as peças paradas */
  superficie(x, y, ignora) {
    let z = 0;
    if (dentro(x, y, G.ent)) z = G.ent.z; else if (dentro(x, y, G.sai)) z = G.sai.z;
    else if (Math.abs(x - G.desc.x) <= G.desc.lado / 2 + 4 && Math.abs(y - G.desc.y) <= G.desc.lado / 2 + 4) z = (Math.abs(x - G.desc.x) > G.desc.lado / 2 - 6 || Math.abs(y - G.desc.y) > G.desc.lado / 2 - 6) ? G.desc.alt : 2;
    const h = G.peca.lado / 2 + 1;
    for (const l of [this.ent, this.sai, this.mesa]) for (const p of l) if (p !== ignora && Math.abs(p.x - x) < h && Math.abs(p.y - y) < h) z = Math.max(z, p.z + G.peca.alt);
    return z;
  }
  /** quanto a ponta (ou a peça presa) entrou num obstáculo, em mm (≤ 0 = livre) */
  penetracao(tcp) {
    const baixo = tcp.z - (this.presa ? G.peca.alt : 0);
    return this.superficie(tcp.x, tcp.Y, this.presa) - 2 - baixo;      // a ventosa de fole cede 2 mm
  }
  passo(dt, tcp, saidaVacuo) {
    const E = G.ent, S = G.sai;
    // unidade de preparação de ar: a pressão cai em ~3 s quando o registro fecha e volta em ~1,5 s
    this.pAr += ((this.falha.ar ? 0 : 0.55) - this.pAr) * Math.min(1, dt / (this.falha.ar ? 1.1 : 0.5));
    this.arOk = this.pAr >= 0.45; saidaVacuo = saidaVacuo && this.pAr >= 0.30;      // sem ar o ejetor venturi não gera vácuo
    const m1 = this.m1 && !this.falha.q1, m2 = this.m2 && !this.falha.q2;           // disjuntor-motor desarmado: o contator fecha mas o motor não gira
    this.gira1 = m1; this.gira2 = m2;
    if (this.pulsoSolta) { this.pulsoSolta = false; if (this.presa) this.solta(tcp); }
    // esteira de entrada: anda até o batente e acumula
    if (m1) {
      this.ent.sort((a, b) => b.x - a.x);
      let lim = E.xPara;
      if (this.presa && dentro(this.presa.x, this.presa.y, E) && this.presa.z < E.z + G.peca.alt + 1) lim = Math.min(lim, this.presa.x - E.passo);   // a peça que está subindo ainda segura a fila
      for (const p of this.ent) { p.x = Math.min(lim, p.x + E.vel * this.vel1 * dt); lim = p.x - E.passo; }
      if (this.alimenta && this.ent.length < 9 && (!this.ent.length || this.ent[this.ent.length - 1].x > E.xNasce + 150)) this.ent.push({ id: this.id++, x: E.xNasce, y: E.y, z: E.z, rot: 0 });
    }
    // esteira de saída: leva até o fim, onde a peça cai na caixa
    if (m2) for (const p of this.sai) p.x += S.vel * this.vel2 * dt;
    for (let i = this.sai.length - 1; i >= 0; i--) if (this.sai[i].x > S.x1 + 10) { const p = this.sai.splice(i, 1)[0]; this.cont.pecas++; const k = S.pistas.reduce((m, y, j) => (Math.abs(p.y - y) < Math.abs(p.y - S.pistas[m]) ? j : m), 0); this.cont.pista[k]++; }
    this.b1 = !this.falha.b1 && this.ent.some((p) => Math.abs(p.x - E.xPara) < 2.5);
    this.b2 = this.sai.some((p) => p.x > S.xPlace - 32 && p.x < S.xPlace + 32);
    this.b3 = this.sai.some((p) => Math.abs(p.x - S.xB3) < 22);
    // garra de vácuo
    const topo = G.peca.alt;
    if (saidaVacuo && !this.presa) {
      let alvo = null;
      for (const l of [this.ent, this.sai, this.mesa]) for (const p of l) if (Math.abs(p.x - tcp.x) < 11 && Math.abs(p.y - tcp.Y) < 11 && tcp.z - (p.z + topo) < 3.5 && tcp.z - (p.z + topo) > -3) alvo = { l, p };
      if (alvo) { if ((this.tVac += dt) > 0.06) { alvo.l.splice(alvo.l.indexOf(alvo.p), 1); this.presa = alvo.p; this.presa.dx = alvo.p.x - tcp.x; this.presa.dy = alvo.p.y - tcp.Y; this.tVac = 0; } } else this.tVac = 0;
    } else if (!saidaVacuo && this.presa) {
      if ((this.tVac += dt) > 0.003) { this.solta(tcp); this.tVac = 0; }      // ejetor com sopro: solta na hora
    } else this.tVac = 0;
    if (this.presa) { this.presa.x = tcp.x + this.presa.dx; this.presa.y = tcp.Y + this.presa.dy; this.presa.z = tcp.z - topo; this.presa.rot = tcp.r; }
    this.vacuo = !!this.presa && saidaVacuo;
  }
  solta(tcp) {
    const p = this.presa; this.presa = null; if (!p) return;
    const z = this.superficie(p.x, p.y, p); p.queda = p.z - z; p.z = z;
    if (dentro(p.x, p.y, G.sai)) this.sai.push(p);
    else if (dentro(p.x, p.y, G.ent)) { p.y = G.ent.y; this.ent.push(p); }
    else if (Math.abs(p.x - G.desc.x) < G.desc.lado / 2 && Math.abs(p.y - G.desc.y) < G.desc.lado / 2) this.cont.descarte++;
    else { this.mesa.push(p); this.cont.caidas++; }
    void tcp;
  }
  limpa() { this.mesa = []; }
  retrato() {
    const f = (p) => [p.id, +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), Math.round(p.rot || 0)];
    return { ent: this.ent.map(f), sai: this.sai.map(f), mesa: this.mesa.map(f), presa: this.presa ? f(this.presa) : null, vacuo: this.vacuo, cont: this.cont, m1: this.m1, m2: this.m2, g1: !!this.gira1, g2: !!this.gira2, v1: this.vel1, v2: this.vel2, pAr: +this.pAr.toFixed(2), arOk: !!this.arOk, falha: this.falha, luz: this.luz, painel: this.painel, b: [this.b1, this.b2, this.b3], alimenta: this.alimenta };
  }
}
module.exports = { Celula, G };
