/**
 * =====================================================================
 *  A MÁQUINA: modelo físico da célula (roda no servidor, 50 vezes por s)
 * =====================================================================
 *  Recebe as saídas do CLP (S = bits, RS = palavras) e devolve as
 *  entradas do CLP (E = bits, RE = palavras). Não decide nada sozinha:
 *  quem manda é o CLP (real por Modbus TCP, virtual ou manual).
 *
 *  O que é "físico" aqui: esteira com rampa, peças que chegam fora de
 *  posição, sensores fotoelétricos, robô com tempos de movimento, pega
 *  por vácuo, encaixe no berço com tolerância, troca de bandeja e o
 *  circuito de segurança (emergência e porta cortam o movimento mesmo
 *  que o CLP mande continuar).
 * =====================================================================
 */
"use strict";

const { GEO, PRODUTOS, BITS_MAQUINA, BITS_CLP, REGS_MAQUINA, REGS_CLP, ETAPAS_ROBO, berco, paraInt16 } = require("./comum");

const rad = (g) => (g * Math.PI) / 180;
const suave = (k) => k * k * (3 - 2 * k);
const ACEL_ESTEIRA = 900;            // mm/s²
const HOME = GEO.robo.home;

class Maquina {
  /**
   * @param {object} o  cfg = parâmetros do processo (objeto vivo), defeitosDe(cena) = lista de ids, log(texto)
   */
  constructor(o) {
    this.cfg = o.cfg;
    this.defeitosDe = o.defeitosDe;
    this.log = o.log || (() => {});
    this.produtoSugerido = null;       // vem do programa carregado no CV-X (quando ligado)
    this.S = {}; BITS_CLP.forEach((b) => { this.S[b.nome] = false; });
    this.RS = {}; REGS_CLP.forEach((r) => { this.RS[r.nome] = 0; });
    this.E = {}; BITS_MAQUINA.forEach((b) => { this.E[b.nome] = false; });
    this.RE = {}; REGS_MAQUINA.forEach((r) => { this.RE[r.nome] = 0; });
    this.op = { emergencia: false, portaAberta: false, botoes: { BT_LIGA: 0, BT_DESLIGA: 0, BT_RESET: 0 } };
    this.reiniciar();
  }

  reiniciar() {
    this.t = 0;
    this.seq = 0;
    this.esteira = { v: 0, pos: 0 };
    this.pecas = [];
    this.distAlim = GEO.passoAlim;
    this.robo = { x: HOME.x, y: HOME.y, z: HOME.z, a: 0, vac: false, pecaId: null, etapa: 0, falha: 0, fim: false, fila: [], seg: null, iniciarAnt: false, resetAnt: false, t0: 0 };
    this.bandejas = [{ id: ++this.seq, y: GEO.bandeja.yCarga, estado: "carga", ninhos: [null, null, null, null, null, null] }];
    this.trocarAnt = false;
    this.cont = { alimentadas: 0, boasNaBandeja: 0, refugoCorreto: 0, falsoRefugo: 0, escapes: 0, malEncaixadas: 0, falhasPega: 0, bandejas: 0, bandejasPerfeitas: 0 };
    this.ciclos = [];
    this.ultimoFim = null;
  }

  get produto() {
    const p = this.cfg.produto;
    if (PRODUTOS[p]) return p;
    return PRODUTOS[this.produtoSugerido] ? this.produtoSugerido : "placa";
  }

  get seguranca() { return !this.op.emergencia && !this.op.portaAberta; }

  apertar(botao, segundos = 0.4) { if (botao in this.op.botoes) this.op.botoes[botao] = segundos; }

  // -------------------------------------------------------------------
  // Um passo de simulação (dt em segundos)
  // -------------------------------------------------------------------
  passo(dt) {
    this.t += dt;
    const seg = this.seguranca;

    // ---- esteira (rampa de aceleração e de parada) ----
    const alvo = this.S.ESTEIRA_LIGA && seg ? this.cfg.velEsteira : 0;
    const e = this.esteira;
    if (e.v < alvo) e.v = Math.min(alvo, e.v + ACEL_ESTEIRA * dt);
    else if (e.v > alvo) e.v = Math.max(alvo, e.v - ACEL_ESTEIRA * (seg ? 1 : 3) * dt);
    const anda = e.v * dt;
    e.pos += anda;
    this.distAlim = Math.min(GEO.passoAlim, this.distAlim + anda);

    // ---- alimentador ----
    if (this.S.ALIMENTADOR && seg && e.v > 5 && this.distAlim >= GEO.passoAlim) this._novaPeca();

    // ---- peças na esteira e caindo no refugo ----
    for (const p of this.pecas) {
      if (p.st === "esteira") {
        p.x += anda;
        if (p.x > GEO.esteira.x1 + 6) { p.st = "caindo"; p.vx = Math.max(e.v, 70); p.vz = 0; p.k = 0; }
      } else if (p.st === "caindo") {
        p.vz -= 5200 * dt;
        p.x += p.vx * dt; p.z += p.vz * dt; p.k = Math.min(1, p.k + dt * 3.2);
        p.x = Math.min(p.x, GEO.refugo.x + 14);
        const noFundo = this.pecas.filter((q) => q.st === "refugo").length;
        if (p.z <= GEO.refugo.zFundo + Math.min(noFundo, 9) * 3.5) this._caiuNoRefugo(p, noFundo);
      }
    }

    // ---- robô e bandejas ----
    this._robo(dt, seg);
    this._bandejas(dt, seg);

    // ---- botões de pulso ----
    for (const k of Object.keys(this.op.botoes)) this.op.botoes[k] = Math.max(0, this.op.botoes[k] - dt);

    this._entradas();
  }

  // -------------------------------------------------------------------
  // Peças
  // -------------------------------------------------------------------
  _novaPeca() {
    const produto = this.produto;
    const lista = this.defeitosDe(produto).filter((d) => d !== "semPeca" && d !== "semEtiqueta");
    const defeitos = {};
    if (lista.length && Math.random() * 100 < this.cfg.pctNg) defeitos[lista[Math.floor(Math.random() * lista.length)]] = true;
    const rnd = (a) => (Math.random() * 2 - 1) * a;
    this.distAlim = 0;
    this.cont.alimentadas++;
    this.pecas.push({
      id: ++this.seq, produto, st: "esteira",
      x: GEO.esteira.x0 - 60, y: Math.round(rnd(this.cfg.dispY) * 10) / 10, z: 0,
      a: PRODUTOS[produto].redondo ? 0 : Math.round(rnd(this.cfg.dispAng) * 10) / 10,
      defeitos, ng: Object.keys(defeitos).length > 0,
    });
  }

  _caiuNoRefugo(p, noFundo) {
    p.st = "refugo";
    p.z = GEO.refugo.zFundo + Math.min(noFundo, 9) * 3.5;
    p.x = GEO.refugo.x + (Math.random() - 0.5) * 16;
    p.y = p.y * 0.4 + (Math.random() - 0.5) * 60;
    p.a += (Math.random() - 0.5) * 50;
    p.k = 0.15 + Math.random() * 0.2;
    if (p.ng) this.cont.refugoCorreto++;
    else { this.cont.falsoRefugo++; this.log(`Peça BOA nº ${p.id} foi para o refugo (falso refugo)`); }
    const velhas = this.pecas.filter((q) => q.st === "refugo");
    if (velhas.length > 12) this.pecas = this.pecas.filter((q) => q !== velhas[0]);
  }

  bloqueia(xSensor) {
    return this.pecas.some((p) => p.st === "esteira" && Math.abs(p.x - xSensor) <= PRODUTOS[p.produto].w / 2);
  }

  /** O que está sob a câmera agora (é isto que o CV-X fotografa quando o trigger chega) */
  sobCamera() {
    let melhor = null;
    for (const p of this.pecas) {
      if (p.st !== "esteira" || Math.abs(p.x - GEO.camera.x) > 220) continue;
      if (!melhor || Math.abs(p.x) < Math.abs(melhor.x)) melhor = p;
    }
    const luz = this.S.ILUMINACAO ? 1 : 0.12;
    if (!melhor) return { presente: false, cena: this.produto, pose: { dx: 0, dy: 0, ang: 0 }, defeitos: {}, luz, id: 0 };
    return {
      presente: true, cena: melhor.produto, id: melhor.id, luz,
      pose: {
        dx: Math.round(((melhor.x - GEO.camera.x) / GEO.mmPorPx) * 10) / 10,
        dy: Math.round(((melhor.y - GEO.camera.y) / GEO.mmPorPx) * 10) / 10,
        ang: melhor.a,
      },
      defeitos: { ...melhor.defeitos },
    };
  }

  // -------------------------------------------------------------------
  // Robô
  // -------------------------------------------------------------------
  _robo(dt, seg) {
    const r = this.robo, S = this.S;
    const habilitado = S.ROBO_HABILITA && seg;
    const iniciar = !!S.ROBO_INICIAR, reset = !!S.ROBO_RESET;

    if (reset && !r.resetAnt && r.falha && !r.seg) { r.falha = 0; this.log("Robô: falha reconhecida (ROBO_RESET)"); }
    if (!iniciar && r.fim) r.fim = false;
    if (iniciar && !r.iniciarAnt) {
      if (this._pronto(habilitado)) this._iniciarCiclo();
      else this.log("Robô: ROBO_INICIAR ignorado (o robô não estava pronto)");
    }
    r.iniciarAnt = iniciar; r.resetAnt = reset;

    if (!habilitado || !r.seg) return;      // sem habilitação o robô fica parado onde está

    let resto = dt * (this.cfg.velRobo / 100);
    while (resto > 1e-9 && r.seg) {
      const s = r.seg;
      const total = s.espera !== undefined ? s.espera : s.T;
      const usar = Math.min(resto, total - s.t);
      s.t += usar; resto -= usar;
      if (s.espera === undefined) {
        const k = suave(Math.min(1, s.t / s.T));
        for (const c of ["x", "y", "z", "a"]) r[c] = s.de[c] + (s.para[c] - s.de[c]) * k;
      }
      if (s.t >= total - 1e-9) {
        if (s.aoFim) this[s.aoFim]();
        this._proximoSeg();
      }
    }
    const peca = r.pecaId && this.pecas.find((p) => p.id === r.pecaId);
    if (peca) {
      const c = Math.cos(rad(r.a)), sn = Math.sin(rad(r.a));
      peca.x = r.x + peca.rx * c - peca.ry * sn;
      peca.y = r.y + peca.rx * sn + peca.ry * c;
      peca.a = r.a + peca.ra;
      peca.z = r.z - PRODUTOS[peca.produto].esp;
    }
  }

  _pronto(habilitado) {
    const r = this.robo;
    return habilitado && !r.seg && !r.fim && !r.falha;
  }

  _mover(para, etapa, aoFim) {
    return { para, etapa, aoFim, t: 0 };
  }

  _proximoSeg() {
    const r = this.robo;
    const s = r.fila.shift() || null;
    r.seg = s;
    if (!s) { r.etapa = 0; return; }
    s.t = 0;
    r.etapa = s.etapa;
    if (s.espera === undefined) {
      s.de = { x: r.x, y: r.y, z: r.z, a: r.a };
      s.para = { ...s.de, ...s.para };
      const dist = Math.hypot(s.para.x - s.de.x, s.para.y - s.de.y, s.para.z - s.de.z);
      s.T = 0.16 + dist / 620;
    }
  }

  _iniciarCiclo() {
    const r = this.robo, RS = this.RS;
    const n = RS.ROBO_POSICAO;
    const tray = this.bandejas.find((b) => b.estado === "carga");
    if (!Number.isInteger(n) || n < 1 || n > 6) return this._falha(102);
    if (!tray) return this._falha(103);
    if (tray.ninhos[n - 1] !== null) return this._falha(104);
    const cx = paraInt16(RS.ROBO_CORR_X) / 10, cy = paraInt16(RS.ROBO_CORR_Y) / 10, ca = paraInt16(RS.ROBO_CORR_ANG) / 10;
    const esp = PRODUTOS[this.produto].esp;
    const b = berco(n);
    const zV = GEO.robo.zViagem;
    r.destino = { n, tray: tray.id, x: GEO.bandeja.x + b.lx, y: tray.y + b.ly };
    r.t0 = this.t;
    r.fila = [
      this._mover({ x: GEO.camera.x + cx, y: GEO.camera.y + cy, z: zV, a: ca }, 1),
      this._mover({ z: esp + 0.5 }, 2),
      { espera: 0.2, etapa: 3, aoFim: "_pegar", t: 0 },
      this._mover({ z: zV }, 4),
      this._mover({ x: r.destino.x, y: r.destino.y, z: zV + 10, a: 0 }, 5),
      this._mover({ z: GEO.bandeja.zPiso + esp + 0.5 }, 6),
      { espera: 0.16, etapa: 7, aoFim: "_soltar", t: 0 },
      this._mover({ z: zV }, 8),
      this._mover({ ...HOME }, 9, "_fim"),
    ];
    this._proximoSeg();
  }

  _falha(codigo) {
    this.robo.falha = codigo;
    this.log("Robô: " + ETAPAS_ROBO[codigo]);
  }

  _pegar() {
    const r = this.robo;
    let alvo = null, dMin = 1e9;
    for (const p of this.pecas) {
      if (p.st !== "esteira") continue;
      const d = Math.hypot(p.x - r.x, p.y - r.y);
      if (d < dMin) { dMin = d; alvo = p; }
    }
    const raio = alvo ? Math.min(PRODUTOS[alvo.produto].w, PRODUTOS[alvo.produto].h) / 2 - 6 : 0;
    if (!alvo || dMin > raio) {
      this.cont.falhasPega++;
      r.vac = false;
      r.fila = [this._mover({ z: GEO.robo.zViagem }, 4), this._mover({ ...HOME }, 9, "_falhaPega")];
      this.log(`Robô: a ventosa desceu em X ${(r.x).toFixed(1)} / Y ${(r.y).toFixed(1)} mm e não achou a peça` + (alvo ? ` (ela estava a ${dMin.toFixed(1)} mm)` : ""));
      return;
    }
    const c = Math.cos(rad(-r.a)), sn = Math.sin(rad(-r.a));
    const ex = alvo.x - r.x, ey = alvo.y - r.y;
    alvo.rx = ex * c - ey * sn; alvo.ry = ex * sn + ey * c; alvo.ra = alvo.a - r.a;
    alvo.st = "garra";
    r.pecaId = alvo.id; r.vac = true;
  }

  _falhaPega() { this._falha(101); }

  _soltar() {
    const r = this.robo;
    const p = this.pecas.find((q) => q.id === r.pecaId);
    r.pecaId = null; r.vac = false;
    if (!p) return;
    const tray = this.bandejas.find((b) => b.id === r.destino.tray);
    const ex = p.x - r.destino.x, ey = p.y - r.destino.y;
    const erroPos = Math.hypot(ex, ey), erroAng = Math.abs(p.a);
    p.mal = erroPos > GEO.tolEncaixe.pos || erroAng > GEO.tolEncaixe.ang;
    p.st = "bandeja"; p.bandeja = tray ? tray.id : 0;
    p.lx = p.x - GEO.bandeja.x; p.ly = p.y - (tray ? tray.y : GEO.bandeja.yCarga);
    p.z = GEO.bandeja.zPiso + (p.mal ? 5 : 0);
    if (tray) tray.ninhos[r.destino.n - 1] = p.id;
    if (p.mal) {
      this.cont.malEncaixadas++;
      this.log(`Berço ${r.destino.n}: peça MAL ENCAIXADA (erro de ${erroPos.toFixed(1)} mm e ${erroAng.toFixed(1)}°; tolerância ${GEO.tolEncaixe.pos} mm e ${GEO.tolEncaixe.ang}°)`);
    }
    if (p.ng) { this.cont.escapes++; this.log(`Berço ${r.destino.n}: peça NG nº ${p.id} foi paletizada (escape de qualidade)`); }
    else this.cont.boasNaBandeja++;
  }

  _fim() {
    const r = this.robo;
    r.fim = true;
    if (this.ultimoFim !== null) { this.ciclos.push(this.t - this.ultimoFim); if (this.ciclos.length > 8) this.ciclos.shift(); }
    this.ultimoFim = this.t;
  }

  // -------------------------------------------------------------------
  // Trocador de bandejas (módulo com comando próprio: só pede e espera)
  // -------------------------------------------------------------------
  _bandejas(dt, seg) {
    const G = GEO.bandeja, r = this.robo;
    const trocar = !!this.S.BANDEJA_TROCAR;
    if (trocar && !this.trocarAnt) {
      const carga = this.bandejas.find((b) => b.estado === "carga");
      if (!carga) this.log("Bandeja: BANDEJA_TROCAR ignorado (troca em andamento)");
      else if (r.seg && r.etapa >= 5 && r.etapa <= 8) this.log("Bandeja: BANDEJA_TROCAR ignorado (robô sobre a bandeja)");
      else {
        const sai = this.bandejas.filter((b) => b.estado === "saida").map((b) => b.id);
        this.pecas = this.pecas.filter((p) => !(p.st === "bandeja" && sai.includes(p.bandeja)));
        this.bandejas = this.bandejas.filter((b) => b.estado !== "saida");
        carga.estado = "saindo";
        const dentro = carga.ninhos.filter((n) => n !== null).map((id) => this.pecas.find((p) => p.id === id)).filter(Boolean);
        this.cont.bandejas++;
        if (dentro.length === 6 && dentro.every((p) => !p.ng && !p.mal)) this.cont.bandejasPerfeitas++;
        else this.log(`Bandeja saiu com ${dentro.length} de 6 peças` + (dentro.some((p) => p.ng) ? ", com peça NG" : "") + (dentro.some((p) => p.mal) ? ", com peça mal encaixada" : ""));
        this.bandejas.push({ id: ++this.seq, y: G.yEntrada, estado: "entrando", ninhos: [null, null, null, null, null, null] });
      }
    }
    this.trocarAnt = trocar;
    if (!seg) return;
    for (const b of this.bandejas) {
      if (b.estado === "saindo") { b.y = Math.min(G.ySaida, b.y + G.vel * dt); if (b.y >= G.ySaida) b.estado = "saida"; }
      else if (b.estado === "entrando") { b.y = Math.min(G.yCarga, b.y + G.vel * dt); if (b.y >= G.yCarga) b.estado = "carga"; }
    }
  }

  // -------------------------------------------------------------------
  // Entradas do CLP
  // -------------------------------------------------------------------
  _entradas() {
    const E = this.E, r = this.robo, op = this.op;
    const habilitado = this.S.ROBO_HABILITA && this.seguranca;
    E.BT_LIGA = op.botoes.BT_LIGA > 0;
    E.BT_DESLIGA = op.botoes.BT_DESLIGA > 0;
    E.BT_RESET = op.botoes.BT_RESET > 0;
    E.EMERGENCIA_OK = !op.emergencia;
    E.PORTA_FECHADA = !op.portaAberta;
    E.S1_ENTRADA = this.bloqueia(GEO.s1);
    E.S2_INSPECAO = this.bloqueia(GEO.s2);
    E.S3_REFUGO = this.bloqueia(GEO.s3);
    E.ROBO_PRONTO = this._pronto(habilitado);
    E.ROBO_EM_CICLO = !!r.seg;
    E.ROBO_FIM_CICLO = r.fim;
    E.ROBO_FALHA = r.falha > 0;
    E.ROBO_VACUO_OK = r.pecaId !== null;
    E.ROBO_ZONA_LIVRE = r.x >= 150;
    const carga = this.bandejas.find((b) => b.estado === "carga");
    E.BANDEJA_PRONTA = !!carga;
    this.RE.ROBO_ETAPA = r.falha || r.etapa;
    this.RE.PECAS_NA_BANDEJA = carga ? carga.ninhos.filter((n) => n !== null).length : 0;
    this.RE.VELOC_ESTEIRA = Math.round(this.esteira.v);
  }

  // -------------------------------------------------------------------
  // Retrato para a tela (enviado ~20 vezes por segundo)
  // -------------------------------------------------------------------
  retrato() {
    const a1 = (v) => Math.round(v * 10) / 10;
    const r = this.robo;
    const tray = (id) => this.bandejas.find((b) => b.id === id);
    const media = this.ciclos.length ? this.ciclos.reduce((a, b) => a + b, 0) / this.ciclos.length : 0;
    return {
      t: Math.round(this.t * 1000),
      esteira: { v: a1(this.esteira.v), pos: a1(this.esteira.pos) },
      pecas: this.pecas.map((p) => {
        let x = p.x, y = p.y;
        if (p.st === "bandeja") { const b = tray(p.bandeja); x = GEO.bandeja.x + p.lx; y = (b ? b.y : GEO.bandeja.yCarga) + p.ly; }
        return { i: p.id, p: p.produto, s: p.st, x: a1(x), y: a1(y), z: a1(p.z), a: a1(p.a), d: Object.keys(p.defeitos), m: p.mal ? 1 : 0, k: p.k ? Math.round(p.k * 100) / 100 : 0 };
      }),
      robo: { x: a1(r.x), y: a1(r.y), z: a1(r.z), a: a1(r.a), vac: r.vac || (r.seg && r.etapa === 3) ? 1 : 0, etapa: r.falha || r.etapa },
      bandejas: this.bandejas.map((b) => ({ i: b.id, y: a1(b.y), e: b.estado })),
      op: { emergencia: this.op.emergencia, portaAberta: this.op.portaAberta },
      E: BITS_MAQUINA.map((b) => (this.E[b.nome] ? 1 : 0)),
      S: BITS_CLP.map((b) => (this.S[b.nome] ? 1 : 0)),
      RE: REGS_MAQUINA.map((x) => this.RE[x.nome]),
      RS: REGS_CLP.map((x) => paraInt16(this.RS[x.nome])),
      cont: { ...this.cont, cicloS: a1(media), ppm: media ? a1(60 / media) : 0 },
      produto: this.produto,
    };
  }
}

module.exports = { Maquina };
