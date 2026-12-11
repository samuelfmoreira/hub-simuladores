'use strict';
/**
 * Rede pneumática da bancada. Modelo de nós e ligações:
 *   nó      = um trecho de ar com a mesma pressão (vias unidas por tubos, uma câmara de cilindro, a rede depois do Lubrefil)
 *   ligação = uma passagem entre dois nós com condutância C, em NL/(s·bar): caminho aberto de válvula, restrição, conexão
 * Vazão por ligação: q = C · (p1 − p2). Pressão de cada nó: p = n / V  (n em bar·L, ar tratado como isotérmico).
 * A cada passo de 2 ms o conjunto é resolvido de forma implícita (Gauss-Seidel), o que mantém o cálculo estável mesmo
 * com volumes pequenos. Os êmbolos andam pela diferença de força entre as câmaras, com atrito e mola (simples ação).
 * Pressões internas em bar ABSOLUTO; tudo que sai para a tela é pressão manométrica (bar g).
 */
const { PN } = require('./kit');

const ATM = 1.0;
// C das 5/2: 2,9 NL/(s·bar), o valor C da folha de dados da Festo VUVS-L20 (vazão nominal 700 l/min). Os demais são proporcionais ao tamanho de cada peça.
const C_VALV = 2.9, C_32 = 2.0, C_BOTAO = 1.6, C_FLUXO = 2.4, C_CIL = 1.6, C_REG = 12, C_ESC = 6, C_LOG = 2.0, C_ABERTO = 4, C_SIL = 3.2;
const V_TANQUE = 200, V_REDE = 0.5, V_NO = 0.008, V_MORTO = 0.004;
const FAD = 0.85 * 1000 / 60;             // R5.5i a 7,5 bar: 0,85 m³/min = 14,2 NL/s (dado de catálogo)
// Dados da VUVS-L20 (servopilotada, piloto interno): a monoestável pede 2,5 bar na via 1 para comutar e a biestável 1,5 bar.
// Tempos de comutação: liga 14 ms, desliga 21 ms (monoestável) e 10 ms de reversão (biestável).
const P_PILOTO = { v52_sol: 2.5, v52_sol2: 1.5 };
const T_LIGA = 0.014, T_DESLIGA = 0.021, T_REVERSAO = 0.010;

const ehValvula = (c) => /^v[35]2/.test(c.tipo), ehCilindro = (c) => /^cil/.test(c.tipo);
const VALVULAS = PN.filter(ehValvula), CILINDROS = PN.filter(ehCilindro);       // as de fábrica (o kit vivo fica em cada Pneumatica)
const ESCAPES = { v52_sol: ['3', '5'], v52_sol2: ['3', '5'], v52_pil: ['3', '5'], v32_sol: ['3'], v32_botao: ['3'], escape: ['3'], silenciador: ['atm'] };

class Pneumatica {
  /** lista = componentes pneumáticos do kit vivo (os de fábrica mais os que o aluno acrescentou). */
  constructor(salvo = {}, lista = PN) {
    this.tanque = ATM + 7.2;
    this.comp = { ligado: false, estado: 'parado', t: 0, temp: 25, horas: 1284.6, emerg: false, online: 6.5, offline: 7.5, giro: 0 };
    this.registro = false; this.pReg = salvo.pReg !== undefined ? salvo.pReg : 6;
    this.fluxo = {}; this.valv = {}; this.botao = {}; this.manual = {}; this.cil = {}; this.pressos = {}; this.salvo = salvo;
    this.vazao = 0; this.qReg = 0; this.condensado = 0.15; this.vazamentos = []; this.escapes = {}; this.tubos = salvo.tubos || [];
    this.setKit(lista);
  }

  /** Troca a lista de componentes: cria o estado dos novos, apaga o dos que saíram e refaz os nós. */
  setKit(lista) {
    this.PN = lista; this.PN_ID = Object.fromEntries(lista.map((c) => [c.id, c])); this.VALV = lista.filter(ehValvula); this.CIL = lista.filter(ehCilindro);
    const s = this.salvo || {}, mantem = (mapa, quais, novo) => { for (const k of Object.keys(mapa)) if (!quais.some((c) => c.id === k)) delete mapa[k]; for (const c of quais) if (!(c.id in mapa)) mapa[c.id] = novo(c); };
    mantem(this.fluxo, lista.filter((c) => c.tipo === 'fluxo'), (c) => (s.fluxo && s.fluxo[c.id] !== undefined ? s.fluxo[c.id] : 100));
    mantem(this.valv, this.VALV, () => ({ s: 0, alvo: 0 }));
    mantem(this.botao, lista.filter((c) => c.tipo === 'v32_botao'), () => false);
    mantem(this.cil, this.CIL, (c) => { const Ap = Math.PI * c.d * c.d / 4; return { x: 0, v: 0, Ap, Ar: Ap - Math.PI * c.haste * c.haste / 4, pA: ATM, pB: ATM, carga: 0 }; });
    mantem(this.pressos, lista.filter((c) => c.tipo === 'pressostato'), (c) => ({ on: false, ajuste: s.pressos && s.pressos[c.id] !== undefined ? s.pressos[c.id] : c.id === 'B3' && s.press !== undefined ? s.press : 4 }));
    this.press = this.pressos.B3;                            // o de fábrica, pelo nome antigo
    for (const k of Object.keys(this.manual)) if (!this.PN_ID[k.split(':')[0]]) delete this.manual[k];
    const tem = (via) => { const c = this.PN_ID[via.split(':')[0]]; return !!c && c.vias.includes(via.split(':')[1]); };
    this.setTubos(this.tubos.filter((t) => tem(t[0]) && tem(t[1])));
  }

  /** Refaz os nós a partir dos tubos. Mantém a pressão que cada via tinha. */
  setTubos(tubos) {
    const antes = this.noDe ? (via) => this.P[this.noDe.get(via)] : () => ATM;
    const pai = new Map(), acha = (x) => { if (!pai.has(x)) pai.set(x, x); let r = x; while (pai.get(r) !== r) r = pai.get(r); return r; }, une = (a, b) => { pai.set(acha(a), acha(b)); };
    const comTubo = new Set();
    for (const [a, b] of tubos) { une(a, b); comTubo.add(a); comTubo.add(b); }
    for (const c of this.PN) { if (c.tipo === 't') { une(`${c.id}:a`, `${c.id}:b`); une(`${c.id}:a`, `${c.id}:c`); } if (c.tipo === 'distribuidor') c.vias.forEach((v) => une(`${c.id}:1`, `${c.id}:${v}`)); }
    // nós fixos: 0 = atmosfera, 1 = saída do regulador (pressão alvo); nó 2 = rede (depois do Lubrefil, bloco distribuidor)
    const P = [ATM, ATM, antes('0D:1') || ATM], V = [1, 1, V_REDE], noDe = new Map(), porRaiz = new Map([[acha('0D:1'), 2]]);
    this.abertos = [];                                       // pontas de conexão T sem tubo: furo para a atmosfera
    for (const c of this.PN) for (const v of c.vias) {
      const via = `${c.id}:${v}`, r = acha(via);
      const sozinho = !comTubo.has(via) && c.tipo !== 't' && c.tipo !== 'distribuidor';
      if (sozinho) { noDe.set(via, 0); continue; }
      if (!porRaiz.has(r)) { porRaiz.set(r, P.length); P.push(antes(via) || ATM); V.push(V_NO); }
      const i = porRaiz.get(r); noDe.set(via, i);
      if (i > 2) V[i] += 0.004;
      if (c.tipo === 't' && !comTubo.has(via)) this.abertos.push({ via, no: i });
    }
    // T sem nenhum tubo: não é furo de nada
    this.abertos = this.abertos.filter((a) => { const c = a.via.split(':')[0]; return ['a', 'b', 'c'].some((v) => comTubo.has(`${c}:${v}`)); });
    this.camara = {};
    for (const c of this.CIL) { const s = this.cil[c.id]; this.camara[c.id] = { A: P.length, B: c.tipo === 'cil_da' ? P.length + 1 : -1 }; P.push(s.pA); V.push(1); if (c.tipo === 'cil_da') { P.push(s.pB); V.push(1); } }
    this.P = P; this.V = V; this.noDe = noDe; this.tubos = tubos.map((t) => t.slice());
    this.ligadas = comTubo;
  }

  /** Pressão manométrica (bar g) numa via. */
  p(via) { const i = this.noDe.get(via); return i === undefined ? 0 : this.P[i] - ATM; }

  passoCompressor(dt) {
    const c = this.comp, pg = this.tanque - ATM;
    if (c.emerg || !c.ligado) { if (c.estado !== 'parado') c.estado = 'parado'; }
    else if (c.estado === 'parado') { c.estado = 'partindo'; c.t = 0; }
    else if (c.estado === 'partindo') { c.t += dt; if (c.t >= 4) { c.estado = pg < c.offline ? 'carga' : 'alivio'; c.t = 0; } }
    else if (c.estado === 'carga') { if (pg >= c.offline) { c.estado = 'alivio'; c.t = 0; } }
    else if (c.estado === 'alivio') { c.t += dt; if (pg <= c.online) { c.estado = 'carga'; c.t = 0; } else if (c.t > 90) { c.estado = 'espera'; c.t = 0; } }
    else if (c.estado === 'espera') { if (pg <= c.online) { c.estado = 'partindo'; c.t = 0; } }
    const girando = c.estado === 'carga' || c.estado === 'alivio' ? 1 : c.estado === 'partindo' ? Math.min(1, c.t / 3) : 0;
    c.giro += (girando - c.giro) * Math.min(1, dt * 2.5);
    if (c.estado === 'carga') this.tanque += FAD * dt / V_TANQUE;
    if (girando > 0.5) c.horas += dt / 3600;
    const alvoT = c.estado === 'carga' ? 88 : c.estado === 'alivio' ? 74 : c.estado === 'partindo' ? 45 : 25;
    c.temp += (alvoT - c.temp) * dt / (alvoT > c.temp ? 45 : 240);
    this.tanque = Math.max(ATM, this.tanque - Math.max(0, this.qReg) * dt / V_TANQUE);
  }

  /**
   * Um passo. sol = { '1M1': bool, ... } solenoides energizados (vem do circuito elétrico).
   */
  passo(dt, sol) {
    this.passoCompressor(dt);
    const P = this.P, V = this.V, n = (via) => this.noDe.get(via), L = [];
    const liga = (i, j, C, info) => { if (i !== j && C > 0) L.push([i, j, C, info]); };
    const pg = (via) => P[n(via)] - ATM;

    // ---- carretéis
    for (const c of this.VALV) {
      const v = this.valv[c.id], m = (lado) => !!this.manual[`${c.id}:${lado}`];
      if (c.tipo === 'v52_sol') v.alvo = (sol[c.sol14] || m('14')) && pg(`${c.id}:1`) >= P_PILOTO.v52_sol ? 1 : 0;
      else if (c.tipo === 'v52_sol2') { const pil = pg(`${c.id}:1`) >= P_PILOTO.v52_sol2, a = (sol[c.sol14] || m('14')) && pil, b = (sol[c.sol12] || m('12')) && pil; if (a && !b) v.alvo = 1; else if (b && !a) v.alvo = 0; }
      else if (c.tipo === 'v32_sol') v.alvo = sol[c.sol14] || m('14') ? 1 : 0;
      else if (c.tipo === 'v52_pil') { const a = pg(`${c.id}:14`) >= 2 || m('14'), b = pg(`${c.id}:12`) >= 2 || m('12'); if (a && !b) v.alvo = 1; else if (b && !a) v.alvo = 0; }
      else if (c.tipo === 'v32_botao') v.alvo = this.botao[c.id] ? 1 : 0;
      const duplo = c.tipo === 'v52_sol2' || c.tipo === 'v52_pil';
      v.s = v.alvo > v.s ? Math.min(v.alvo, v.s + dt / (duplo ? T_REVERSAO : T_LIGA)) : Math.max(v.alvo, v.s - dt / (duplo ? T_REVERSAO : T_DESLIGA));
    }

    // ---- ligações conforme o estado de cada componente (lv: entre duas vias do mesmo componente)
    for (const c of this.PN) {
      const id = c.id, q = (v) => n(`${id}:${v}`), lv = (a, b, C) => liga(q(a), q(b), C, [`${id}:${a}`, `${id}:${b}`]);
      switch (c.tipo) {
        case 'v52_sol': case 'v52_sol2': case 'v52_pil': { const s = this.valv[id].s;
          if (s < 0.3) { lv('1', '2', C_VALV); lv('4', '5', C_VALV); } else if (s > 0.7) { lv('1', '4', C_VALV); lv('2', '3', C_VALV); }
          break; }
        case 'v32_sol': case 'v32_botao': { const s = this.valv[id].s, C = c.tipo === 'v32_sol' ? C_32 : C_BOTAO;
          if (s < 0.3) lv('2', '3', C); else if (s > 0.7) lv('1', '2', C);
          break; }
        case 'fluxo': { const livre = P[q('1')] >= P[q('2')], k = this.fluxo[id] / 100; lv('1', '2', livre ? C_FLUXO : C_FLUXO * Math.pow(k, 2.3)); break; }       // agulha: a passagem cresce devagar no começo do curso do parafuso
        case 'ou': lv('2', P[q('1')] >= P[q('11')] ? '1' : '11', C_LOG); break;
        case 'e': lv('2', P[q('1')] <= P[q('11')] ? '1' : '11', C_LOG); break;
        case 'escape': if (P[q('1')] >= P[q('2')] - 0.03) lv('1', '2', C_VALV); else lv('2', '3', C_ESC); break;
        case 'cil_da': liga(q('A'), this.camara[id].A, C_CIL, null); liga(q('B'), this.camara[id].B, C_CIL, null); break;
        case 'cil_sa': liga(q('A'), this.camara[id].A, C_CIL, null); break;
        case 'silenciador': liga(q('1'), 0, C_SIL, [`${id}:1`, `${id}:atm`]); break;          // o ar que chega pelo tubo sai para a atmosfera pelo bronze poroso: conta como escape, não como vazamento
        default: break;
      }
    }
    for (const a of this.abertos) liga(a.no, 0, C_ABERTO, [null, a.via]);
    // Lubrefil: registro aberto -> o regulador leva a rede até a pressão ajustada (limitada pelo reservatório); fechado -> a rede descarrega
    P[1] = Math.min(ATM + this.pReg, this.tanque);
    if (this.registro) liga(2, 1, C_REG, 'reg'); else liga(2, 0, 4, 'descarga');

    // ---- volumes das câmaras e solução implícita
    for (const c of this.CIL) { const s = this.cil[c.id], k = this.camara[c.id]; V[k.A] = V_MORTO + s.Ap * s.x * 1000; P[k.A] = s.pA; if (k.B >= 0) { V[k.B] = V_MORTO + s.Ar * (c.curso - s.x) * 1000; P[k.B] = s.pB; } }
    const N = P.length, base = P.slice(), viz = Array.from({ length: N }, () => []);
    for (const [i, j, C] of L) { viz[i].push([j, C]); viz[j].push([i, C]); }
    for (let volta = 0; volta < 14; volta++) for (let i = 2; i < N; i++) {
      const k = dt / V[i]; let sc = 0, scp = 0;
      for (const [j, C] of viz[i]) { sc += C; scp += C * P[j]; }
      if (sc > 0) P[i] = (base[i] + k * scp) / (1 + k * sc);
    }
    // ---- vazões: consumo do reservatório, escapes e vazamentos
    let qReg = 0; const vaz = [], esc = {};
    for (const [i, j, C, info] of L) {
      const qv = C * (P[i] - P[j]);
      if (info === 'reg') { qReg = -qv; continue; }
      if (!Array.isArray(info) || (i !== 0 && j !== 0)) continue;
      const saindo = j === 0 ? qv : -qv, aberta = info[j === 0 ? 1 : 0]; if (!aberta || saindo < 0.05) continue;       // a via aberta é a do lado da atmosfera
      const [cid, via] = aberta.split(':'), tipo = this.PN_ID[cid] && this.PN_ID[cid].tipo;
      if ((ESCAPES[tipo] || []).includes(via)) esc[cid] = (esc[cid] || 0) + saindo; else vaz.push({ via: aberta, q: saindo });
    }
    this.qReg = qReg; this.vazao += (Math.max(0, qReg) * 60 - this.vazao) * Math.min(1, dt * 8); this.vazamentos = vaz; this.escapes = esc;
    this.condensado = Math.min(1, this.condensado + Math.max(0, qReg) * dt * 0.0006);

    // ---- êmbolos
    for (const c of this.CIL) {
      const s = this.cil[c.id], k = this.camara[c.id];
      let nA = P[k.A] * V[k.A], nB = k.B >= 0 ? P[k.B] * V[k.B] : 0;
      const pB = k.B >= 0 ? P[k.B] : ATM, mola = c.tipo === 'cil_sa' ? 14 + 320 * s.x : 0;
      const F = (P[k.A] - ATM) * 1e5 * s.Ap - (pB - ATM) * 1e5 * s.Ar - mola;
      const m = 0.2 + s.carga, Fc = 6 + s.carga * 3, visc = c.tipo === 'cil_sa' ? 120 : 80;      // simples ação: o ar da câmara da mola sai por um respiro pequeno
      if (s.v === 0 && Math.abs(F) < Fc + 3) { /* parado: o atrito estático segura */ }
      else {
        const dir = s.v !== 0 ? Math.sign(s.v) : Math.sign(F);
        let v = (s.v + dt * (F - dir * Fc) / m) / (1 + dt * visc / m);
        if (s.v !== 0 && Math.sign(v) !== Math.sign(s.v) && Math.abs(F) < Fc + 3) v = 0;       // parou por atrito
        s.v = v; s.x += v * dt;
        if (s.x <= 0) { s.x = 0; if (s.v < 0) s.v = 0; } else if (s.x >= c.curso) { s.x = c.curso; if (s.v > 0) s.v = 0; }
      }
      const VA = V_MORTO + s.Ap * s.x * 1000; s.pA = nA / VA;
      if (k.B >= 0) { const VB = V_MORTO + s.Ar * (c.curso - s.x) * 1000; s.pB = nB / VB; }
    }
    // ---- pressostato (histerese de 0,4 bar)
    for (const id in this.pressos) { const b = this.pressos[id], pp = this.p(`${id}:1`); if (pp >= b.ajuste) b.on = true; else if (pp < b.ajuste - 0.4) b.on = false; }
  }

  retrato() {
    const r1 = (v) => Math.round(v * 100) / 100, vias = {};
    for (const [via, i] of this.noDe) vias[via] = r1(this.P[i] - ATM);
    const cil = {}; for (const c of this.CIL) { const s = this.cil[c.id]; cil[c.id] = { x: Math.round(s.x * 1e5) / 1e5, v: r1(s.v), pA: r1(s.pA - ATM), pB: r1(s.pB - ATM) }; }
    const valv = {}; for (const c of this.VALV) valv[c.id] = Math.round(this.valv[c.id].s * 100) / 100;
    const c = this.comp;
    return { tanque: r1(this.tanque - ATM), rede: r1(this.P[2] - ATM), pReg: this.pReg, registro: this.registro, vazao: Math.round(this.vazao), condensado: r1(this.condensado),
      comp: { ligado: c.ligado, estado: c.estado, temp: Math.round(c.temp), horas: Math.round(c.horas * 10) / 10, emerg: c.emerg, giro: r1(c.giro), online: c.online, offline: c.offline },
      vias, cil, valv, fluxo: Object.assign({}, this.fluxo), press: { on: this.press.on, ajuste: this.press.ajuste }, pressos: Object.fromEntries(Object.entries(this.pressos).map(([k, v]) => [k, { on: v.on, ajuste: v.ajuste }])), botao: Object.assign({}, this.botao), manual: Object.assign({}, this.manual),
      vazamentos: this.vazamentos.map((v) => ({ via: v.via, q: Math.round(v.q * 60) })), escapes: Object.fromEntries(Object.entries(this.escapes).map(([k, v]) => [k, Math.round(v * 60)])) };
  }
}

module.exports = { Pneumatica, ATM, FAD, P_PILOTO, VALVULAS, CILINDROS };
