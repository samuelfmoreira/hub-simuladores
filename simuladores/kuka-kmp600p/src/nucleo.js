'use strict';
/**
 * Núcleo do simulador KUKA KMP 600P: a plataforma móvel, a fábrica em volta e (em src/fleet.js) o gerenciador de frota.
 * Determinístico: passo fixo de 2 ms, sem relógio do sistema e sem sorteio. Tudo o que tem número vem do manual
 * "BA KMP 600P series V1" (20.01.2026); o que não está no manual é marcado como [exemplo de integrador].
 */
const M = require('./mapa');
const { Fleet } = require('./fleet');
const { Slam } = require('./slam');

// ------------------------------------------------------------------ dados do manual (cap. 4.1 e 3.4.2)
const KMP = {
  comp: 0.980, larg: 0.686, alt: 0.270, peso: 163, cargaNominal: 600,
  vMaxVazio: 2.0, vMaxCarga: 1.5, acelVazio: 0.8, acelCarga: 0.6,
  wMax: 35 * Math.PI / 180, alfaVazio: 100 * Math.PI / 180, alfaCarga: 60 * Math.PI / 180,
  desacelSeg: 1.25, cursoLift: 0.080, tempoLift: 3.0,
  tReacaoScanner: 0.368, tReacaoEmerg: 0.258, vT1: 0.2, vT2: 0.6,
  bateria: { V: 48, Ah: 24, Wh: 1152, vMaxCarga: 54.45, vCorte: 37.5, iNominal: 12, iMax: 16 },
  // autonomia (manual 4.1): sem carga >= 8,5 h e com carga plena >= 5,5 h (100 -> 10 %); inativo >= 15 h (100 -> 5 %)
  consumoVazio: 90 / 8.5, consumoCheio: 90 / 5.5, consumoInativo: 95 / 15,          // % por hora
};
// Campos de proteção por velocidade (manual 3.4.2, Fig. 3-1): [velocidade máx. (m/s), frente (m), lateral (m)]
const CAMPOS = {
  vazio: [[0.126, 0.349, 0.194], [0.730, 0.778, 0.396], [1.386, 1.574, 0.396], [2.120, 2.747, 0.396]],
  carga: [[0.126, 0.349, 0.194], [0.540, 0.616, 0.396], [1.070, 1.148, 0.396], [1.596, 1.806, 0.396]],
  giro: [0.300, 0.349, 0.344],
};
// AppCase 3 (manual 5.3): campo limitado, 0,3 m/s, até 2 min, reset automático. O tamanho do campo é do integrador.
const APPCASE = { n: 3, vMax: 0.3, limite: 120, frente: 0.20, lateral: 0.04, distancia: 2.0 };     // [exemplo de integrador]
const FOLGA_RACK = 0.045;          // vão entre a placa de carga abaixada e o fundo do rack (câmera lê o QR do rack a 40–105 mm)
const HL = KMP.comp / 2, HW = KMP.larg / 2;

const FALAS = {          // manual 2.2.14 (o alto-falante vem mudo de fábrica)
  esquerda: 'Atenção, virando à esquerda', direita: 'Atenção, virando à direita', baixando: 'Atenção, baixando', levantando: 'Atenção, levantando',
  obstaculo: 'Obstáculo à frente', cargaIni: 'Carregamento iniciado', cargaFim: 'Carregamento parado', manut: 'AMR em modo de manutenção',
  auto: 'AMR em modo automático', emergOn: 'Parada de emergência pressionada', emergOff: 'Parada de emergência liberada', erro: 'Erro de sistema',
  freio: 'Freios liberados', bumper: 'Colisão de para-choque', campo: 'Campo de segurança violado', appcase: 'Caso especial de segurança ativado',
  ligado: 'KUKA AMR, leve sua logística para o próximo nível',
};

const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const angN = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
const aprox = (v, alvo, passo) => (v < alvo ? Math.min(alvo, v + passo) : Math.max(alvo, v - passo));

function pontosRet(x0, y0, x1, y1, passo = 0.1) {
  const p = [];
  for (let x = x0; x <= x1 + 1e-9; x += passo) { p.push([x, y0], [x, y1]); }
  for (let y = y0; y <= y1 + 1e-9; y += passo) { p.push([x0, y], [x1, y]); }
  return p;
}

class Nucleo {
  constructor(o = {}) {
    this.log = o.log || (() => {});
    this.aoGravar = o.aoGravar || (() => {});
    this.t = 0; this._k = 0; this._falaId = 0;
    const s = o.salvos || {};
    this.cfg = Object.assign({
      escalaBateria: 20,            // a bateria anda 20x mais rápido que o real (didático); 1 = tempo real
      ipClp: '192.168.100.10', portaClp: 502, unitId: 1, pollMs: 200,
    }, s.cfg || {});
    this.eventos = [];             // diário (últimos 60)
    this.clpConectado = false;
    this.fixos = this._corposFixos();
    this.reiniciarPlanta(true);
    this.fleet = new Fleet(this, s.fleet || {});
    this.slam = new Slam(this, s.slam || {});          // mapeamento por SLAM (src/slam.js)
    this._ev('Simulador iniciado. O AMR está desligado na estação de carregamento.');
  }

  // ================================================================== montagem
  _corposFixos() {
    const S = M.SALA, c = [];
    const add = (nome, r) => c.push({ nome, r, pts: pontosRet(r[0], r[1], r[2], r[3]) });
    add('parede norte', [S.x0, S.y0 - 0.1, S.x1, S.y0]); add('parede sul', [S.x0, S.y1, S.x1, S.y1 + 0.1]);
    add('parede oeste', [S.x0 - 0.1, S.y0, S.x0, S.y1]); add('parede leste', [S.x1, S.y0, S.x1 + 0.1, S.y1]);
    add('divisória', [S.divisoria - 0.08, S.y0, S.divisoria + 0.08, S.portaY0]); add('divisória', [S.divisoria - 0.08, S.portaY1, S.divisoria + 0.08, S.y1]);
    add('estação de carregamento', [1.50, 11.76, 2.03, 12.24]);
    add('injetora', [6.9, 12.0, 11.0, 13.7]); add('esteira da injetora', [11.0, 12.55, 11.82, 13.05]);
    add('esteira da linha', [9.73, 1.1, 14.47, 2.3]); add('posto do robô da linha', [12.0, 2.2, 13.2, 2.8]); add('bancada colaborativa', [15.6, 12.1, 17.6, 13.1]);
    add('gradil da célula', [14.8, 0.6, 18.4, 0.64]); add('gradil da célula', [14.8, 0.6, 14.84, 5.4]); add('gradil da célula', [18.36, 0.6, 18.4, 5.4]);
    add('gradil da célula', [14.8, 5.36, 15.6, 5.4]); add('gradil da célula', [17.2, 5.36, 18.4, 5.4]);
    add('robô da célula', [16.12, 2.52, 16.68, 3.08]); add('máquina da célula', [17.35, 1.2, 18.3, 3.9]);
    add('coluna de comando', [10.4, 5.4, 11.2, 5.8]);
    // periféricos e mobiliário (desenhados no 3D nas mesmas posições)
    add('gabinete do robô', [15.0, 0.06, 15.8, 0.54]); add('secador de granulado', [7.05, 14.05, 7.65, 14.65]); add('termorregulador', [9.55, 14.04, 10.05, 14.46]);
    add('estante do supermercado', [2.2, 0.08, 8.6, 0.72]); add('bancada de manutenção', [0.1, 3.6, 0.85, 6.4]); add('porta-paletes', [19.5, 0.12, 25.5, 1.3]); add('paletes da expedição', [19.8, 12.1, 24.4, 14.6]);
    return c;
  }

  reiniciarPlanta(inicial) {
    const n10 = M.no(10);
    this.amr = {
      x: n10.x, y: n10.y, th: 0, v: 0, w: 0,
      energia: 'off', tBoot: 0, chave: 'AUT', modo: null, freioSolto: false,
      estop: [false, false, false, false], estopExterno: false, precisaReset: false, tReset: 0, resetApertado: false,
      bumper: false, campo: false, tReacao: 0, paradaSeg: false, tLivre: 0,
      obst: false, dObst: Infinity, tObst: 0,
      localizado: false, noAtual: 10, ultimoNo: 10, sobreQR: true, emAresta: null,
      lift: 0, liftAlvo: 0, rack: null, comCarga: false,
      soc: 72, carregando: false, tensao: 49.9, corrente: 0, ciclosCarga: 0,
      tempE: 27, tempD: 27, tempLift: 26, odometro: 0, horas: 0, liftVezes: 0, giros: 0,
      appCase: 0, tAppCase: 0, erro: null, wifi: true, volume: 0, idioma: 'en',
      luzes: { fita: true, qrRack: false, qrPiso: true, carga: true },
      pend: { cabo: false, habilita: 0, t2: false, jx: 0, jy: 0, sobe: false, desce: false, giraH: false, giraA: false },
      fala: null, girando: 0,
    };
    this.rota = null;
    this.planta = {
      racks: M.RACKS_INICIAIS.map((r) => { const n = M.no(r.no); return { codigo: r.codigo, modelo: r.modelo, no: r.no, x: n.x, y: n.y, th: Math.PI / 2, nivel: r.nivel, erguido: false, tNo: 0, massaExtra: 0 }; }),
      linha: { ligada: false, produtos: [{ x: 13.6, ok: null }, { x: 11.2, ok: true }], tProx: 0, montados: 0, semKit: 0, tParada: 0, travado: false },
      inj: { habilitada: false, tCiclo: 0, molde: 0, pecas: [], produzidas: 0, noChao: 0 },
      cel: { habilitado: false, fase: 'casa', p: 0, idx: -1, feitas: 0, falha: '', cortinaLivre: true, muting: false, mutingInseguro: false },
      porta: { pos: 0, falha: '', sinal: false },
      carregador: { modo: 'auto', ligado: true, status: 'Connect Bat', tensao: 0, corrente: 0, tempo: 0, ah: 0, kwh: 0, temp: 25, emerg: false },
      painel: { s1: false, s2: false, s3: false, s0: false, b1: false, b2: false, b3: false },
      obst: [],              // obstáculos do instrutor
      pessoas: [],           // quem está andando pela fábrica (tela do PC ou óculos): some se ficar 1,5 s sem dar notícia
      kpi: { jobs: 0 },
    };
    this.clp = {};           // últimos valores escritos pelo CLP (por nome de variável)
    this._bordas = {};
    this.falhas = { qrRuim: 0, scannerSujo: false };
    if (!inicial) { this.fleet.reiniciar(); this._ev('Planta reiniciada pelo instrutor.'); }
  }

  _ev(txt, nivel = 'info') { this.eventos.push({ t: +this.t.toFixed(2), txt, nivel }); if (this.eventos.length > 60) this.eventos.shift(); if (nivel !== 'info') this.log(txt); }
  _fala(chave) { const a = this.amr; a.fala = { id: ++this._falaId, txt: FALAS[chave] || chave, t: this.t }; }
  _erro(cod, txt) { const a = this.amr; if (a.erro && a.erro.cod === cod) return; a.erro = { cod, txt, t: this.t }; this._fala('erro'); this._ev(`AMR: ${txt}`, 'erro'); this.fleet.aoErroDoRobo(txt); }

  // ================================================================== campos de proteção
  nivelCampo(v, carga) { const T = carga ? CAMPOS.carga : CAMPOS.vazio; const av = Math.abs(v); for (let i = 0; i < T.length; i++) if (av <= T[i][0] + 1e-9) return i; return T.length - 1; }
  campoAtual() {
    const a = this.amr;
    if (a.appCase) return { nivel: 'AppCase ' + a.appCase, frente: APPCASE.frente, lateral: APPCASE.lateral, tras: 0.02, tipo: 'appcase' };
    if (Math.abs(a.w) > 0.02 && Math.abs(a.v) < 0.02) return { nivel: 'giro', frente: CAMPOS.giro[1], lateral: CAMPOS.giro[2], tras: CAMPOS.giro[1], tipo: 'giro' };
    const T = a.comCarga ? CAMPOS.carga : CAMPOS.vazio, i = this.nivelCampo(a.v, a.comCarga);
    return { nivel: i + 1, frente: T[i][1], lateral: T[i][2], tras: 0.02, tipo: 'linear' };
  }
  // maior velocidade que deixa o campo de proteção livre até um obstáculo a d metros (com a frenagem até o nível de baixo)
  vPermitida(d, carga) {
    const T = carga ? CAMPOS.carga : CAMPOS.vazio, ac = carga ? KMP.acelCarga : KMP.acelVazio;
    for (let i = T.length - 1; i >= 0; i--) {
      const vAbaixo = i ? T[i - 1][0] : 0;
      if (d >= T[i][1] + 0.15 + (T[i][0] * T[i][0] - vAbaixo * vAbaixo) / (2 * ac)) return T[i][0];
    }
    return 0;
  }

  // pontos que o plano dos scanners (170 mm do piso) enxerga agora
  _pontosVisiveis() {
    const pts = [];
    const a = this.amr, P = this.planta;
    for (const c of this.fixos) for (const p of c.pts) pts.push(p);
    if (P.porta.pos < 0.93) for (let y = M.SALA.portaY0; y <= M.SALA.portaY1 + 1e-9; y += 0.1) pts.push([M.SALA.divisoria, y]);
    for (const r of P.racks) {
      if (r.codigo === a.rack) continue;
      const c = Math.cos(r.th), s = Math.sin(r.th);
      for (const [lx, ly] of [[0.475, 0.475], [0.475, -0.475], [-0.475, 0.475], [-0.475, -0.475]]) pts.push([r.x + lx * c - ly * s, r.y + lx * s + ly * c]);
    }
    for (const o of P.obst) for (const p of o.pts) pts.push(p);
    for (const o of P.pessoas) for (const p of o.pts) pts.push(p);
    return pts;
  }

  // varredura: devolve { dFrente (m até o obstáculo no sentido do movimento), violado, contato }
  _varrer(sentido) {
    const a = this.amr, c = Math.cos(a.th), s = Math.sin(a.th), campo = this.campoAtual();
    let dF = Infinity, violado = false, contato = false, quem = '';
    const giro = campo.tipo === 'giro';
    const latCorredor = HW + Math.max(campo.lateral, a.appCase ? APPCASE.lateral : 0.396);
    for (const p of this._pontosVisiveis()) {
      const dx = p[0] - a.x, dy = p[1] - a.y;
      if (dx * dx + dy * dy > 30) continue;
      let lx = dx * c + dy * s; const ly = -dx * s + dy * c;
      if (sentido < 0) lx = -lx;                                  // andando de ré: o "à frente" é a traseira
      const aly = Math.abs(ly);
      if (Math.abs(lx) <= HL + 0.005 && aly <= HW + 0.005) contato = true;
      if (giro) { if (Math.abs(lx) <= HL + campo.frente && aly <= HW + campo.lateral) violado = true; continue; }
      if (lx > 0 && aly <= latCorredor) dF = Math.min(dF, lx - HL);
      if (lx >= -HL - campo.tras && lx <= HL + campo.frente && aly <= HW + campo.lateral) violado = true;
    }
    return { dFrente: dF, violado, contato };
  }

  // ================================================================== passo de simulação
  passo(dt) {
    this.t += dt; this._k++;
    if (this.planta.pessoas.length && this._k % 100 === 0) this.planta.pessoas = this.planta.pessoas.filter((o) => this.t - o.t < 1.5);
    this._passoEnergia(dt);
    this._passoSeguranca(dt);
    this._passoMovimento(dt);
    this._passoLift(dt);
    this._passoBateria(dt);
    this._passoPlanta(dt);
    this.fleet.passo(dt);
    this.slam.passo(dt);
  }

  ligado() { return this.amr.energia === 'on'; }
  emAuto() { const a = this.amr; return a.energia === 'on' && a.modo === 'AUT'; }
  emergencia() { const a = this.amr; return a.estop.some(Boolean) || a.estopExterno; }
  bloqueadoSeg() { const a = this.amr; return this.emergencia() || a.precisaReset || a.bumper || a.paradaSeg || !!a.erro; }

  _passoEnergia(dt) {
    const a = this.amr;
    if (a.energia === 'boot') {
      a.tBoot += dt;
      if (a.tBoot >= 6) { a.energia = 'on'; a.modo = null; this._fala('ligado'); this._ev('AMR: inicialização concluída. Escolha o modo e pressione Iniciar.'); }
    }
    if (a.energia !== 'off') a.horas += dt;
    if (a.soc <= 0.05 && a.energia !== 'off') { this._desligar('BMS desligou a bateria (tensão de corte 37,5 V)'); }
  }
  _desligar(motivo) {
    const a = this.amr;
    a.energia = 'off'; a.modo = null; a.freioSolto = false; a.v = 0; a.w = 0; a.localizado = false; a.carregando = false; a.appCase = 0;
    a.campo = false; a.paradaSeg = false; a.obst = false; this.rota = null;
    this.fleet.aoRoboOffline();
    this._ev(`AMR desligado${motivo ? ': ' + motivo : ''}.`, motivo ? 'erro' : 'info');
  }

  _passoSeguranca(dt) {
    const a = this.amr;
    if (a.energia !== 'on') return;
    // botão Reset: segurar 2 s (manual 8.1)
    if (a.resetApertado) {
      a.tReset += dt;
      if (a.tReset >= 2 && !a._resetFeito) {
        a._resetFeito = true;
        if (this.emergencia()) this._ev('Reset recusado: há botão de parada de emergência pressionado.', 'aviso');
        else {
          const tinha = a.precisaReset || a.bumper || a.erro;
          a.precisaReset = false; a.bumper = false; a.erro = null;
          if (tinha) { a.tLivre = 0; this._ev('AMR: reset aceito.'); this.fleet.aoResetDoRobo(); }
        }
      }
    } else { a.tReset = 0; a._resetFeito = false; }

    if (this._k % 5) return;                       // varredura dos scanners a cada 10 ms
    const sentido = a.v < -0.005 ? -1 : (this.rota && this.rota.tr && this.rota.tr.re && this.rota.fase === 'andar' ? -1 : 1);
    const var_ = this._varrer(sentido);
    a.dObst = var_.dFrente;
    const emManual = a.modo === 'MAN' || a.modo === 'FREIO';
    // para-choque: contato físico, em qualquer modo
    if (var_.contato && !a.bumper && (Math.abs(a.v) > 0.01 || Math.abs(a.w) > 0.01)) {
      a.bumper = true; a.v = 0; a.w = 0; this._fala('bumper'); this._ev('AMR: colisão de para-choque. Afaste o obstáculo e faça o reset (2 s).', 'erro');
    }
    // campo de proteção (só em automático: em T1/T2 o sistema de detecção de pessoas fica anulado, manual 3.4.2)
    const sujo = this.falhas.scannerSujo;
    if (!emManual && a.modo === 'AUT') {
      if ((var_.violado || sujo) && !a.campo) { a.campo = true; a.tReacao = 0; a.tLivre = 0; }
      if (a.campo) {
        a.tReacao += 0.01;
        if (!a.paradaSeg && a.tReacao >= KMP.tReacaoScanner) { a.paradaSeg = true; this._fala('campo'); this._ev(sujo ? 'AMR: scanner a laser com erro (janela suja): parada de segurança.' : 'AMR: campo de proteção violado: parada de segurança 1.', 'aviso'); }
        if (!var_.violado && !sujo) { a.tLivre += 0.01; if (a.tLivre >= 1.0 && Math.abs(a.v) < 0.005) { a.campo = false; a.paradaSeg = false; this._ev('AMR: campo de proteção livre: confirmação automática, o movimento continua.'); } }
        else a.tLivre = 0;
      }
    } else if (a.campo) { a.campo = false; a.paradaSeg = false; }
  }

  // ------------------------------------------------------------------ movimento
  _passoMovimento(dt) {
    const a = this.amr;
    if (a.energia !== 'on') { a.v = 0; a.w = 0; return; }
    const acel = a.comCarga ? KMP.acelCarga : KMP.acelVazio, alfa = a.comCarga ? KMP.alfaCarga : KMP.alfaVazio;
    let vAlvo = 0, wAlvo = 0, desacel = acel;

    if (this.bloqueadoSeg()) { desacel = KMP.desacelSeg; a.obst = false; }
    else if (a.modo === 'MAN') { [vAlvo, wAlvo] = this._comandoManual(); }
    else if (a.modo === 'FREIO') { if (a.freioSolto && a._empurra) { vAlvo = Math.sign(a._empurra) * 0.25; a._empurra -= vAlvo * dt; if (Math.abs(a._empurra) < 0.004) a._empurra = 0; } }
    else if (a.modo === 'AUT' && this.rota) { [vAlvo, wAlvo] = this._seguirRota(dt, acel); }
    else a.obst = false;

    // rampas (a parada de segurança 1 freia a 1,25 m/s², manual 3.4.3)
    a.v = aprox(a.v, vAlvo, (Math.abs(vAlvo) < Math.abs(a.v) ? desacel : acel) * dt);
    a.w = aprox(a.w, wAlvo, (this.bloqueadoSeg() ? 3 : alfa) * dt);
    if (a.v || a.w) {
      a.th = angN(a.th + a.w * dt);
      a.x += a.v * Math.cos(a.th) * dt; a.y += a.v * Math.sin(a.th) * dt;
      a.odometro += Math.abs(a.v) * dt;
      if (a.rack) { const r = this.rackPorCodigo(a.rack); r.x = a.x; r.y = a.y; r.th = a.th; }
    }
    // leitura do código QR de piso (câmera voltada para baixo)
    if (this._k % 25 === 0) this._lerQR();
    // AppCase: limite de 2 min (manual 5.3)
    if (a.appCase === 3) { a.tAppCase += dt; if (a.tAppCase > APPCASE.limite) { a.appCase = 0; this._erro('APPCASE', 'AppCase 3 passou do limite de 2 min com o campo de proteção reduzido'); } }
    // temperatura dos motores (modelo simples de 1ª ordem)
    const esf = Math.abs(a.v) * (a.comCarga ? 14 : 8) + Math.abs(a.w) * 6;
    a.tempE += ((26 + esf) - a.tempE) * dt / 90; a.tempD += ((26 + esf) - a.tempD) * dt / 90;
  }

  _comandoManual() {
    const a = this.amr, p = a.pend;
    if (!p.cabo || p.habilita !== 1) return [0, 0];          // homem morto: só na posição central
    const vmax = p.t2 ? KMP.vT2 : KMP.vT1, wmax = KMP.wMax * (p.t2 ? 1 : 0.6);
    let v = lim(p.jy, -1, 1) * vmax, w = lim(p.jx, -1, 1) * wmax;         // jx > 0: joystick para a direita = sentido horário
    if (p.giraH) w = wmax; if (p.giraA) w = -wmax;
    return [v, w];
  }

  _lerQR() {
    const a = this.amr; let achou = null;
    for (const n of M.NOS) if (Math.hypot(n.x - a.x, n.y - a.y) < 0.06) { achou = { n: n.n }; break; }
    if (!achou) for (const q of this._qrInter || (this._qrInter = M.qrIntermediarios())) if (Math.hypot(q.x - a.x, q.y - a.y) < 0.06) { achou = { a: q.a, b: q.b }; break; }
    a.sobreQR = !!achou;
    if (a.modo === 'MAN' || a.modo === 'FREIO' || a.modo === null) {
      if (achou && achou.n) { a.noAtual = achou.n; a.emAresta = null; } else if (achou) { a.noAtual = null; a.emAresta = achou; } else { a.noAtual = null; a.emAresta = null; }
      if (a.localizado && !achou) a.localizado = false;
    }
  }

  // ---- rota = lista de trechos retos; cada trecho: gira no lugar, pede o dispositivo se houver, anda
  planejar(destino) {
    const a = this.amr; let nos = null, inicioLivre = null;
    if (a.noAtual) nos = M.rota(a.noAtual, destino);
    else if (a.emAresta) {
      let melhor = null;
      for (const k of [a.emAresta.a, a.emAresta.b]) {
        const tipo = M.no(k).tipo; if ((tipo === 'vaga' || tipo === 'carga') && k !== destino) continue;
        const r = M.rota(k, destino); if (!r) continue;
        const custo = Math.hypot(M.no(k).x - a.x, M.no(k).y - a.y) + r.length;
        if (!melhor || custo < melhor.custo) melhor = { custo, r };
      }
      if (melhor) { nos = melhor.r; inicioLivre = a.emAresta; }
    }
    if (!nos) return null;
    // pontos do caminho, começando pela posição atual
    const pts = [{ x: a.x, y: a.y, n: a.noAtual || null }];
    const lista = a.noAtual ? nos.slice(1) : nos;
    for (const n of lista) pts.push({ x: M.no(n).x, y: M.no(n).y, n });
    const pernas = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const A = pts[i], B = pts[i + 1];
      const opt = (A.n ? M.aresta(A.n, B.n) : M.aresta(inicioLivre.a, inicioLivre.b)) || {};
      const tipoB = M.no(B.n).tipo, entrando = (opt.doca && tipoB === 'vaga') || (opt.docaRe && tipoB === 'carga');
      const re = opt.doca ? !entrando : (opt.docaRe ? entrando : false);
      const len = Math.hypot(B.x - A.x, B.y - A.y);
      if (len < 0.004) continue;
      const edge = A.n ? [A.n, B.n] : [inicioLivre.a, inicioLivre.b];
      const pontaN = opt.doca || opt.docaRe ? edge.find((k) => ['vaga', 'carga'].includes(M.no(k).tipo)) : 0;
      pernas.push({ na: A.n, edge, x0: A.x, y0: A.y, x1: B.x, y1: B.y, phi: Math.atan2(B.y - A.y, B.x - A.x), len, re, doca: !!(opt.doca || opt.docaRe), entrando, pontaN,
        disp: opt.disp && (opt.disp === 'PORTA' || entrando) ? opt.disp : null, dispZona: opt.disp || null, nos: [{ n: B.n, s: len }] });
    }
    // junta trechos colineares (não para em cada nó do corredor)
    const tr = [];
    for (const p of pernas) {
      const u = tr[tr.length - 1];
      if (u && !u.doca && !p.doca && !p.disp && u.re === p.re && Math.abs(angN(u.phi - p.phi)) < 1e-6) {
        for (const k of p.nos) u.nos.push({ n: k.n, s: u.len + k.s }); u.len += p.len; u.x1 = p.x1; u.y1 = p.y1;
      } else tr.push(p);
    }
    return { nos, tr };
  }
  iniciarRota(plano, aoFim) { this.rota = { tr: null, lista: plano.tr, i: -1, fase: 'prox', aoFim, s: 0, encurtar: false }; }
  // para onde estiver (cancelamento FORCE, erro, troca de modo): se ficou no meio de um trecho, o Fleet replaneja a partir dele
  pararNoLugar() {
    const R = this.rota, a = this.amr; if (!R) return;
    if (R.fase === 'andar' && R.tr) {
      const T = R.tr; let ant = T.na, prox = null;
      for (const k of T.nos) { if (k.s <= R.s + 0.03) ant = k.n; else { prox = k.n; break; } }
      if (prox != null && !M.NOS.some((n) => Math.hypot(n.x - a.x, n.y - a.y) < 0.06)) { a.emAresta = ant ? { a: ant, b: prox } : { a: T.edge[0], b: T.edge[1] }; a.noAtual = null; }
    }
    if (a.appCase === 3) a.appCase = 0;
    this.rota = null; a.obst = false;
  }

  _seguirRota(dt, acel) {
    const a = this.amr, R = this.rota, F = this.fleet;
    const fim = (abortado) => { const f = R.aoFim; this.rota = null; a.obst = false; a.girando = 0; if (f) f({ abortado }); return [0, 0]; };
    if (R.fase === 'prox') {
      if (R.encurtar && R.i >= 0 && R.i + 1 < R.lista.length) return fim(true);
      R.i++;
      if (R.i >= R.lista.length) return fim(false);
      R.tr = R.lista[R.i]; R.s = 0; R.fase = R.tr.disp ? 'pedir' : 'girar'; R.tEspera = 0;
    }
    const T = R.tr;
    const pausa = F.pausado();
    if (R.encurtar && (R.fase === 'pedir' || (R.fase === 'girar' && Math.abs(a.w) < 0.02))) { if (T.disp) F.pedir(T.disp, false); return fim(true); }
    if (R.fase === 'pedir') {
      F.pedir(T.disp, true);
      if (F.liberado(T.disp) && !pausa) { R.fase = 'girar'; F.etapaDispositivo(T.disp, false); } else { R.tEspera += dt; F.etapaDispositivo(T.disp, true); }
      return [0, 0];
    }
    if (R.fase === 'girar') {
      const alvo = angN(T.phi + (T.re ? Math.PI : 0)), d = angN(alvo - a.th);
      if (Math.abs(d) < 0.003 && Math.abs(a.w) < 0.02) {
        a.th = alvo; a.girando = 0; R.fase = 'andar';
        return [0, 0];
      }
      if (pausa) return [0, 0];
      if (!a.girando && Math.abs(d) > 0.2) { a.girando = d > 0 ? 1 : -1; a.giros++; this._fala(d > 0 ? 'direita' : 'esquerda'); }
      const alfa = a.comCarga ? KMP.alfaCarga : KMP.alfaVazio;
      const w = Math.min(KMP.wMax, Math.sqrt(2 * alfa * Math.abs(d)) * 0.92 + 0.004);
      return [0, Math.sign(d) * w];
    }
    // ---- andar
    const sent = T.re ? -1 : 1;
    // progresso ao longo do trecho (projeção), e correção fina de rumo
    const ux = Math.cos(T.phi), uy = Math.sin(T.phi);
    R.s = (a.x - T.x0) * ux + (a.y - T.y0) * uy;
    const resto = T.len - R.s;
    // nós por onde passa
    for (const k of T.nos) if (!k.ok && R.s >= k.s - 0.03) { k.ok = true; this._chegouNo(k.n); if (a.erro) return [0, 0]; }
    if (resto < 0.003 && Math.abs(a.v) < 0.03) {
      a.x = T.x1; a.y = T.y1; a.v = 0; a.obst = false;
      if (a.rack) { const r = this.rackPorCodigo(a.rack); r.x = a.x; r.y = a.y; }
      a.appCase = T.doca && T.entrando && M.no(T.pontaN).tipo === 'vaga' ? 7 : 0;     // parada sob o rack: AppCase 7 (sem limite de tempo)
      // saiu da zona do dispositivo: baixa o pedido
      if (T.dispZona && (T.dispZona === 'PORTA' || !T.entrando)) F.pedir(T.dispZona, false);
      R.fase = 'prox'; return [0, 0];
    }
    let vLim = a.comCarga ? Math.min(KMP.vMaxCarga, F.cfg.vCarga) : Math.min(KMP.vMaxVazio, F.cfg.vVazio);
    // AppCase na doca (entrar/sair de baixo do rack, encostar no carregador)
    if (T.doca) {
      const P = M.no(T.pontaN), dPonta = Math.hypot(P.x - a.x, P.y - a.y);
      if (dPonta <= APPCASE.distancia) { if (a.appCase !== APPCASE.n) { if (!a.appCase) this._fala('appcase'); a.appCase = APPCASE.n; a.tAppCase = 0; } vLim = Math.min(vLim, APPCASE.vMax); }
      else if (a.appCase) a.appCase = 0;
    }
    // obstáculo à frente: reduz para o campo de proteção caber (câmeras 3D enxergam até 4 m)
    let vObs = vLim;
    if (a.appCase) { if (a.dObst < APPCASE.frente + 0.1) vObs = 0; }
    else if (a.dObst <= 4) vObs = Math.min(vLim, this.vPermitida(a.dObst, a.comCarga));
    if (vObs === 0) { a.tObst += dt; if (!a.obst && a.tObst > 0.4) { a.obst = true; this._fala('obstaculo'); this._ev('AMR: obstáculo na trajetória. Aguardando o caminho ficar livre.', 'aviso'); } }
    else { a.tObst = 0; if (a.obst) { a.obst = false; this._ev('AMR: caminho livre, seguindo.'); } }
    let u = Math.min(vLim, vObs, Math.sqrt(Math.max(0, 2 * acel * (resto - 0.001))) + 0.01);
    if (pausa) u = 0;
    // correção de rumo proporcional ao erro lateral (navegação por QR: precisão de trajetória de ±10 mm)
    const lateral = -(a.x - T.x0) * uy + (a.y - T.y0) * ux;
    const rumo = angN(T.phi + (T.re ? Math.PI : 0) - a.th);
    const w = lim(rumo * 2.5 - sent * lateral * 1.5, -0.3, 0.3);
    return [sent * u, Math.abs(a.v) > 0.02 ? w : 0];
  }

  _chegouNo(n) {
    const a = this.amr;
    if (this.falhas.qrRuim === n) { this._erro('QR', `Código QR de piso do nó ${n} não detectado (posição não confiável)`); a.localizado = false; a.noAtual = null; a.emAresta = null; return; }
    a.noAtual = n; a.ultimoNo = n; a.emAresta = null;
  }

  // ------------------------------------------------------------------ elevação (80 mm em 3 s)
  _passoLift(dt) {
    const a = this.amr;
    if (a.energia !== 'on') return;
    let alvo = a.liftAlvo;
    if (a.modo === 'MAN' && a.pend.cabo && a.pend.habilita === 1) { if (a.pend.sobe) alvo = a.liftAlvo = KMP.cursoLift; else if (a.pend.desce) alvo = a.liftAlvo = 0; else alvo = a.liftAlvo = a.lift; }
    if (this.emergencia() || a.precisaReset || a.erro || a.bumper) return;       // a emergência para também a elevação (manual 8.1)
    if (Math.abs(alvo - a.lift) < 1e-6) return;
    const antes = a.lift;
    // rack travado pela estação: o acionamento de elevação não vence a trava
    if (alvo > a.lift && a.lift >= FOLGA_RACK - 0.001 && !a.rack) {
      const r = this.rackNoPonto(a.x, a.y, 0.06);
      if (r && r.no === 25 && this.planta.linha.travado) { a.liftAlvo = a.lift; this._erro('LIFT', 'Erro do acionamento de elevação: rack travado na vaga da linha (LM_Trava = 1)'); return; }
    }
    a.lift = aprox(a.lift, alvo, KMP.cursoLift / KMP.tempoLift * dt);
    a.tempLift += (a.rack ? 0.5 : 0.2) * dt;
    // pega o rack quando a placa encosta; solta quando ele apoia no piso
    if (antes < FOLGA_RACK && a.lift >= FOLGA_RACK && !a.rack) {
      const r = this.rackNoPonto(a.x, a.y, 0.06);
      if (r) { a.rack = r.codigo; r.erguido = true; r.no = null; a.liftVezes++; if (this.massaRack(r) > KMP.cargaNominal) this._ev(`Atenção: rack ${r.codigo} com ${Math.round(this.massaRack(r))} kg, acima dos 600 kg. A KMP não detecta sobrecarga (manual 2.2.3).`, 'erro'); }
    }
    if (antes >= FOLGA_RACK && a.lift < FOLGA_RACK && a.rack) {
      const r = this.rackPorCodigo(a.rack); r.erguido = false; r.no = a.noAtual; r.tNo = 0; r.x = a.x; r.y = a.y; r.th = a.th; a.rack = null;
    }
    // interruptores de proximidade de detecção de carga (cenário 2 do manual, 5.4.2): placa metálica sob o rack
    a.comCarga = !!a.rack && a.lift >= FOLGA_RACK;
    a.tempLift += (26 - a.tempLift) * dt / 120;
  }
  liftEmMovimento() { return Math.abs(this.amr.liftAlvo - this.amr.lift) > 1e-5; }
  rackPorCodigo(c) { return this.planta.racks.find((r) => r.codigo === c) || null; }
  rackNoPonto(x, y, tol) { return this.planta.racks.find((r) => !r.erguido && Math.hypot(r.x - x, r.y - y) < tol) || null; }
  rackNoNo(n) { return this.planta.racks.find((r) => r.no === n && !r.erguido) || null; }
  massaRack(r) { const m = M.MODELOS[r.modelo]; return m.tara + m.cargaCheia * r.nivel + (r.massaExtra || 0); }

  // ------------------------------------------------------------------ bateria LiFePO4 48 V / 24 Ah e estação de carregamento
  _passoBateria(dt) {
    const a = this.amr, B = KMP.bateria, C = this.planta.carregador, k = this.cfg.escalaBateria;
    const naEstacao = Math.hypot(a.x - M.no(10).x, a.y - M.no(10).y) < 0.03 && Math.abs(angN(a.th)) < 0.05;
    // estação: modo automático (o Fleet comanda) ou forçado (START na tela da estação)
    const pedido = C.modo === 'auto' ? (this.fleet.querCarregar() && a.luzes.carga) : C.ligado;
    const podia = naEstacao && !C.emerg && a.soc < 100 && (C.modo === 'forcado' || a.energia === 'on');
    const carregar = pedido && podia;
    if (carregar && !a.carregando) { a.carregando = true; a.ciclosCarga++; C.tempo = 0; C.ah = 0; C.kwh = 0; if (a.energia === 'on') this._fala('cargaIni'); this._ev('Estação de carregamento: carregando (12 A).'); }
    if (!carregar && a.carregando) { a.carregando = false; if (a.energia === 'on') this._fala('cargaFim'); this._ev(`Estação de carregamento: parou em ${a.soc.toFixed(0)} %.`); }
    let i = 0;
    if (a.carregando) {
      i = a.soc < 92 ? B.iNominal : Math.max(1, B.iNominal * (100 - a.soc) / 8);
      a.soc = Math.min(100, a.soc + i / B.Ah * 100 / 3600 * dt * k);
      C.tempo += dt * k; C.ah += i * dt * k / 3600; C.kwh += i * a.tensao * dt * k / 3.6e6; C.temp += ((25 + i * 1.4) - C.temp) * dt / 40;
    } else {
      C.temp += (25 - C.temp) * dt / 60;
      if (a.energia !== 'off') {
        const mov = Math.abs(a.v) > 0.01 || Math.abs(a.w) > 0.01 || this.liftEmMovimento();
        let taxa = KMP.consumoInativo;
        if (mov) { const m = a.rack ? this.massaRack(this.rackPorCodigo(a.rack)) : 0; taxa = KMP.consumoVazio + (KMP.consumoCheio - KMP.consumoVazio) * Math.min(1, m / KMP.cargaNominal); }
        if (a.energia === 'standby') taxa = KMP.consumoInativo * 0.4;
        a.soc = Math.max(0, a.soc - taxa / 3600 * dt * k);
        i = -taxa / 100 * B.Ah;
      }
    }
    const curva = [[0, 42.0], [5, 46.5], [10, 48.0], [20, 48.8], [50, 49.6], [80, 50.2], [90, 50.6], [100, 51.6]];
    let ocv = curva[0][1]; for (let j = 1; j < curva.length; j++) if (a.soc <= curva[j][0]) { const [s0, v0] = curva[j - 1], [s1, v1] = curva[j]; ocv = v0 + (v1 - v0) * (a.soc - s0) / (s1 - s0); break; }
    a.corrente = i; a.tensao = lim(ocv + (i > 0 ? i * 0.22 : i * 0.05), B.vCorte, B.vMaxCarga);
    C.tensao = naEstacao ? a.tensao : 0; C.corrente = a.carregando ? i : 0;
    C.status = C.emerg ? 'Stopped Charging' : !naEstacao ? 'Connect Bat' : a.carregando ? 'Charging' : a.soc >= 99.9 ? 'Charged' : (C.modo === 'forcado' && !C.ligado) || (C.modo === 'auto' && !pedido) ? 'Charger Ready' : 'Stopped Charging';
  }

  // ================================================================== planta (processos em volta do AMR)
  cv(nome) { return !!this.clp[nome]; }             // valor de uma saída do CLP (0 se a rede caiu)
  _passoPlanta(dt) {
    const P = this.planta, a = this.amr, emerg = P.painel.s0;
    // --- porta automática (3 s de curso; os dois contatores juntos travam por intertravamento elétrico)
    // pt.local: chave local na caixa de comando da porta ('abrir' ou 'fechar'); vazia, quem manda é o CLP. A porta à mão não fecha com a fotocélula cortada.
    const pt = P.porta, abre = (pt.local ? pt.local === 'abrir' : this.cv('PT_Abre')) && !emerg && !pt.falha, fecha = (pt.local ? pt.local === 'fechar' && pt.fotocelulaLivre !== false : this.cv('PT_Fecha')) && !emerg && !pt.falha;
    const noVao = Math.abs(a.x - M.SALA.divisoria) < HL + 0.15 && a.y > M.SALA.portaY0 && a.y < M.SALA.portaY1;
    pt.fotocelulaLivre = !noVao && ![...P.obst, ...P.pessoas].some((o) => Math.abs(o.x - M.SALA.divisoria) < 0.35 && o.y > M.SALA.portaY0 && o.y < M.SALA.portaY1);
    if (abre && !fecha) pt.pos = Math.min(1, pt.pos + dt / 3);
    if (fecha && !abre) {
      if (noVao && pt.pos < 0.86) { pt.falha = 'A porta fechou sobre o AMR'; this._ev('Porta: fechou com o AMR no vão (use a fotocélula PT_Fotocelula_OK no intertravamento). Reset em S3.', 'erro'); }
      else pt.pos = Math.max(0, pt.pos - dt / 3);
    }
    pt.sinal = this.cv('PT_Sinal');
    if (pt.falha && P.painel.s3) pt.falha = '';

    // --- linha de montagem: esteira a 0,15 m/s, um produto a cada 1,2 m (8 s); cada produto consome 1 kit de 90 (12 min por rack)
    const L = P.linha; L.travado = this.cv('LM_Trava'); L.ligada = this.cv('LM_EsteiraLiga') && !emerg;
    const rLM = this.rackNoNo(25);
    if (L.ligada) {
      for (const p of L.produtos) {
        const antes = p.x; p.x -= 0.15 * dt;
        if (antes > 12.4 && p.x <= 12.4 && p.ok === null) {
          if (rLM && rLM.nivel > 0.001) { p.ok = true; rLM.nivel = Math.max(0, rLM.nivel - 1 / 90); L.montados++; }
          else { p.ok = false; L.semKit++; if (L.semKit === 1 || L.semKit % 5 === 0) this._ev('Linha: produto passou sem kit (pare a esteira quando faltar material).', 'aviso'); }
        }
      }
      L.produtos = L.produtos.filter((p) => p.x > 10.05);
      const ult = L.produtos.reduce((m, p) => Math.max(m, p.x), 0);
      if (ult < 14.15 - 1.2) L.produtos.push({ x: 14.15, ok: null });
    } else if (this.clpConectado) L.tParada += dt;

    // --- injetora: uma peça a cada 12 s; 60 peças enchem o contentor (12 min); o robô de extração leva 3 s e a esteira de saída 2 s
    const I = P.inj; I.habilitada = this.cv('INJ_Habilita') && !emerg;
    const rINJ = this.rackNoNo(27);
    if (I.habilitada) { I.tCiclo += dt; I.molde = (I.tCiclo % 12) / 12; if (I.tCiclo >= 12) { I.tCiclo -= 12; I.pecas.push({ s: -1.5 }); I.produzidas++; } }   // s < 0: 3 s na garra do robô de extração
    for (const p of I.pecas) p.s += dt / 2;                 // a esteira de saída é contínua (motor próprio da injetora)
    while (I.pecas.length && I.pecas[0].s >= 1) {
      I.pecas.shift();
      if (rINJ && rINJ.nivel < 1) rINJ.nivel = Math.min(1, rINJ.nivel + 1 / 60);
      else { I.noChao++; this._ev(rINJ ? 'Injetora: contentor cheio, a peça transbordou.' : 'Injetora: peça caiu no chão (sem contentor na vaga).', 'aviso'); }
    }

    // --- célula robotizada: o robô tira 16 peças da bandeja e alimenta a máquina (12 s de robô + 33 s de máquina = 12 min por bandeja);
    // o robô tem garra dupla: leva a peça bruta, tira a pronta da morsa e a devolve no mesmo ninho da bandeja
    const C = P.cel; C.muting = this.cv('CEL_Muting');
    const rCEL = this.rackNoNo(26);
    // cortina de luz na abertura (y = 5,4 m, x de 15,6 a 17,2 m)
    const corta = (x, y, hx, hy) => Math.abs(y - 5.4) < hy && x > 15.6 - hx && x < 17.2 + hx;
    const alcance = a.rack ? 0.52 : HL;
    C.cortinaLivre = !corta(a.x, a.y, 0.4, alcance) && ![...P.obst, ...P.pessoas].some((o) => corta(o.x, o.y, o.r, o.r + 0.05));
    const roboParado = C.fase === 'casa';
    C.mutingInseguro = C.muting && !roboParado;
    if (!C.cortinaLivre && !C.muting && !C.falha) { C.falha = 'Cortina de luz interrompida sem muting'; this._ev('Célula: cortina de luz interrompida sem muting: robô parado pela segurança. Libere a cortina e pressione S3.', 'erro'); }
    if (emerg && !C.falha && C.fase !== 'casa') C.falha = 'Emergência geral';
    if (C.falha && P.painel.s3 && (C.cortinaLivre || C.muting) && !emerg) { C.falha = ''; this._ev('Célula: segurança rearmada (S3).'); }
    C.habilitado = this.cv('CEL_RoboHabilita') && !emerg && !C.falha;
    const amrDentro = a.x > 14.8 && a.x < 18.4 && a.y < 5.4 - HL;
    if (amrDentro && C.fase !== 'casa' && !C._avisoDentro) { C._avisoDentro = true; this._ev('Célula: o robô entrou em ciclo com o AMR dentro da célula. Mantenha CEL_RoboHabilita em 0 enquanto AMR_PedeCelula estiver em 1.', 'erro'); }
    if (!amrDentro) C._avisoDentro = false;
    if (!C.falha && !emerg) {
      // com o muting ativo o controlador de segurança mantém o robô parado (o muting só vale com o robô em casa)
      if (C.fase === 'casa') { C.tMaq = Math.max(0, (C.tMaq || 0) - dt); if (C.habilitado && rCEL && rCEL.nivel > 0.03 && !C.muting && C.tMaq <= 0) { C.fase = 'pega'; C.p = 0; C.idx = Math.round(rCEL.nivel * 16) - 1; } }
      else {
        const dur = { pega: 3, leva: 5, volta: 4 }[C.fase];
        C.p += dt / dur;
        if (C.p >= 1) {
          C.p = 0;
          if (C.fase === 'pega') { if (rCEL) { C.fase = 'leva'; rCEL.nivel = Math.max(0, C.idx / 16); } else { C.fase = 'volta'; C.idx = -1; } }
          else if (C.fase === 'leva') { C.fase = 'volta'; C.feitas++; }
          else { C.fase = 'casa'; C.idx = -1; C.tMaq = 33; }
        }
      }
    }

    // --- supermercado repõe (20 s) e expedição esvazia (25 s): rotina dos operadores de logística, automática aqui
    for (const r of P.racks) {
      if (r.no == null) continue;
      r.tNo += dt;
      const tipo = M.no(r.no).ext || '';
      if (/^SM/.test(tipo) && r.nivel < 1 && r.tNo > 6) r.nivel = Math.min(1, r.nivel + dt / 20);
      if (/^EXP/.test(tipo) && r.nivel > 0 && r.tNo > 8) r.nivel = Math.max(0, r.nivel - dt / 25);
    }
  }

  // ================================================================== sinais para o CLP e do CLP
  saidasParaClp() {
    const P = this.planta, a = this.amr, F = this.fleet, pa = P.painel;
    const rLM = this.rackNoNo(25), rINJ = this.rackNoNo(27), rCEL = this.rackNoNo(26);
    const job = F.atual;
    return {
      S1_Liga: pa.s1, S2_Desliga_NF: !pa.s2, S3_Reset: pa.s3, S0_Emerg_NF: !pa.s0,
      B1_Chama_Linha: pa.b1, B2_Chama_Injetora: pa.b2, B3_Chama_Celula: pa.b3,
      LM_RackPresente: !!rLM, LM_NivelBaixo: !!rLM && rLM.nivel < 0.15,
      INJ_RackPresente: !!rINJ, INJ_RackCheio: !!rINJ && rINJ.nivel >= 0.95,
      CEL_RackPresente: !!rCEL, CEL_RackVazio: !!rCEL && rCEL.nivel < 0.03,
      CEL_RoboEmCasa: P.cel.fase === 'casa', CEL_Cortina_OK: P.cel.cortinaLivre || P.cel.muting,
      PT_FC_Aberta: P.porta.pos >= 0.995, PT_FC_Fechada: P.porta.pos <= 0.005, PT_Fotocelula_OK: !!P.porta.fotocelulaLivre,
      AMR_PedeLinha: F.pedidos.LINHA, AMR_PedeInjetora: F.pedidos.INJETORA, AMR_PedeCelula: F.pedidos.CELULA, AMR_PedePorta: F.pedidos.PORTA,
      AMR_Disponivel: F.disponivel(), AMR_Falha: F.statusRobo() === 7, AMR_ComCarga: !!a.rack, Missao_Ativa: !!job || F.fila().length > 0,
      HB_Fleet: Math.floor(this.t) & 0xffff, AMR_Status: F.statusRobo(), AMR_Bateria: Math.round(a.soc * 100) / 100, AMR_No: a.ultimoNo || 0,
      AMR_Velocidade: Math.round(a.v * 1000), Missao_Status: job ? job.status : 0, Missao_Etapa: F.etapaCodigo,
      LM_Nivel: rLM ? Math.round(rLM.nivel * 10000) / 100 : 0, INJ_Nivel: rINJ ? Math.round(rINJ.nivel * 10000) / 100 : 0, CEL_Nivel: rCEL ? Math.round(rCEL.nivel * 10000) / 100 : 0,
    };
  }
  entradasClp(vals) {
    for (const [k, v] of Object.entries(vals)) {
      const antes = this.clp[k]; this.clp[k] = v;
      if (v && !antes && /^Chama_/.test(k)) this.fleet.eventoDispositivo(k);       // evento de dispositivo: borda de subida
    }
  }
  redeConectou() { this.clpConectado = true; this._ev('CLP conectado: o Fleet (ECS) está lendo e escrevendo os registradores.'); }
  redeCaiu() {
    if (!this.clpConectado && !Object.keys(this.clp).length) return;
    this.clpConectado = false; this.clp = {};             // estado seguro: todas as saídas do CLP em 0
    this._ev('Sem comunicação com o CLP: saídas em estado seguro (porta, esteira, injetora e robô parados; liberações em 0).', 'aviso');
  }

  // ================================================================== comandos da tela
  comando(c) {
    const a = this.amr, P = this.planta, ok = (extra) => Object.assign({ ok: true }, extra || {}), nao = (erro) => ({ ok: false, erro });
    switch (c.tipo) {
      // ---- painel traseiro da KMP (manual 8.1)
      case 'standby':
        if (a.energia === 'off') { if (a.soc <= 0.05) return nao('Bateria descarregada: carregue no modo forçado da estação.'); a.energia = 'standby'; this._ev('AMR: botão stand-by pressionado. Pressione Iniciar para inicializar.'); return ok(); }
        if (Math.abs(a.v) > 0.01 || this.liftEmMovimento()) return nao('Só desligue com a KMP e a elevação paradas (manual 8.3).');
        this._desligar(''); return ok();
      case 'iniciar':
        if (a.energia === 'off') return nao('A KMP está desligada: pressione o botão stand-by.');
        if (a.energia === 'standby') { a.energia = 'boot'; a.tBoot = 0; this._ev('AMR: inicializando (fita de LED amarela).'); return ok(); }
        if (a.energia === 'boot') return nao('Aguarde o fim da inicialização (a luz do botão Iniciar começa a piscar).');
        if (a.chave === 'FREIO') {
          if (a.modo !== 'FREIO') { if (Math.abs(a.v) > 0.01) return nao('Pare a KMP antes.'); this._trocarModo('FREIO'); a.freioSolto = true; this._fala('freio'); this._ev('AMR: modo de liberação do freio: freios LIBERADOS. A KMP pode ser empurrada.', 'aviso'); }
          else { a.freioSolto = !a.freioSolto; if (a.freioSolto) this._fala('freio'); this._ev(`AMR: freios ${a.freioSolto ? 'liberados' : 'aplicados'}.`); }
          return ok();
        }
        if (a.modo === a.chave) return ok({ msg: 'Modo já ativo.' });
        if (Math.abs(a.v) > 0.01) return nao('Pare a KMP antes de trocar de modo.');
        this._trocarModo(a.chave); return ok();
      case 'chave': if (!['AUT', 'MAN', 'FREIO'].includes(c.v)) return nao('posição inválida'); a.chave = c.v; return ok();
      case 'estop': {
        const i = c.i | 0; if (i < 0 || i > 3) return nao('botão inválido');
        a.estop[i] = c.v == null ? !a.estop[i] : !!c.v;
        if (a.energia === 'on') {
          if (a.estop[i]) { a.precisaReset = true; this._fala('emergOn'); this._ev('AMR: parada de emergência pressionada: parada de segurança 1, inclusive a elevação.', 'erro'); }
          else { this._fala('emergOff'); this._ev('AMR: parada de emergência liberada. Segure o Reset por 2 s.'); }
        }
        return ok();
      }
      case 'reset': a.resetApertado = !!c.v; return ok();
      // ---- controle remoto com fio (manual 13.2)
      case 'slam': return this.slam.comando(c);
      case 'porta': { if (!['abrir', 'fechar', 'auto'].includes(c.v)) return nao('comando da porta inválido'); P.porta.local = c.v === 'auto' ? null : c.v; this._ev(c.v === 'auto' ? 'Porta PT1: chave local em automático, quem comanda é o CLP.' : `Porta PT1: comando local, ${c.v === 'abrir' ? 'abrindo' : 'fechando'} à mão (o CLP não comanda enquanto a chave estiver em manual).`, 'aviso'); return ok(); }
      case 'pend': {
        const p = a.pend;
        for (const k of ['cabo', 't2', 'sobe', 'desce', 'giraH', 'giraA']) if (k in c) p[k] = !!c[k];
        if ('habilita' in c) p.habilita = lim(c.habilita | 0, 0, 2);
        if ('jx' in c) p.jx = lim(+c.jx || 0, -1, 1); if ('jy' in c) p.jy = lim(+c.jy || 0, -1, 1);
        return ok();
      }
      case 'empurrar': if (!(a.modo === 'FREIO' && a.freioSolto)) return nao('Só com os freios liberados (modo de liberação do freio).'); if (a.rack) return nao('Não empurre a KMP carregada (manual 8.5).'); a._empurra = lim(+c.d || 0, -0.5, 0.5); return ok();
      // ---- touchscreen da KMP (manual 2.2.6)
      case 'luz': if (c.k in a.luzes) a.luzes[c.k] = !!c.v; return ok();
      case 'volume': a.volume = lim(c.v | 0, 0, 100); return ok();
      case 'idioma': a.idioma = c.v === 'pt' ? 'pt' : 'en'; return ok();
      case 'reiniciarSistema': if (a.energia !== 'on') return nao('desligada'); if (Math.abs(a.v) > 0.01) return nao('Pare a KMP antes.'); a.energia = 'boot'; a.tBoot = 0; a.modo = null; a.localizado = false; this.rota = null; this.fleet.aoRoboOffline(); this._ev('AMR: sistema reiniciando.'); return ok();
      // ---- estação de carregamento (manual 13.3.2)
      case 'carregador': {
        const C = P.carregador;
        if (c.acao === 'modo') { if (C.ligado && C.modo === 'forcado') return nao('Pressione STOP antes de trocar de modo (manual 13.3.2.2).'); C.modo = C.modo === 'auto' ? 'forcado' : 'auto'; C.ligado = C.modo === 'auto'; }
        if (c.acao === 'start') C.ligado = true; if (c.acao === 'stop') C.ligado = false; if (c.acao === 'emerg') C.emerg = !C.emerg;
        return ok();
      }
      // ---- painel de comando da fábrica e botoeiras de chamada
      case 'botao': if (c.k in P.painel) { if (c.k === 's0') P.painel.s0 = c.v == null ? !P.painel.s0 : !!c.v; else P.painel[c.k] = !!c.v; return ok(); } return nao('botão desconhecido');
      // ---- pessoa andando (modo "Andar" da tela ou óculos): círculo de 0,22 m de raio na altura das pernas
      case 'pessoa': {
        const id = String(c.id || 'pc').slice(0, 24); if (c.sair) { P.pessoas = P.pessoas.filter((o) => o.id !== id); return ok(); }
        const x = +c.x, y = +c.y; if (!isFinite(x) || !isFinite(y) || x < M.SALA.x0 - 1 || x > M.SALA.x1 + 1 || y < M.SALA.y0 - 1 || y > M.SALA.y1 + 1) return nao('posição inválida');
        let o = P.pessoas.find((k) => k.id === id); if (!o) { if (P.pessoas.length >= 8) return nao('gente demais na fábrica'); o = { id, r: 0.22 }; P.pessoas.push(o); this._ev(`Pessoa na fábrica (${id === 'pc' ? 'tela do PC' : 'óculos'}): o AMR para se ela entrar no campo de proteção.`, 'aviso'); }
        o.x = x; o.y = y; o.t = this.t; o.pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + 0.22 * Math.cos(i * Math.PI / 4), y + 0.22 * Math.sin(i * Math.PI / 4)]);
        return ok();
      }
      // ---- bancada do instrutor
      case 'obstaculo': {
        if (c.acao === 'limpar') { P.obst = []; return ok(); }
        if (c.acao === 'remover') { P.obst = P.obst.filter((o) => o.id !== c.id); return ok(); }
        const x = +c.x, y = +c.y; if (!isFinite(x) || !isFinite(y) || x < M.SALA.x0 - 1 || x > M.SALA.x1 + 1 || y < M.SALA.y0 - 1 || y > M.SALA.y1 + 1) return nao('posição inválida');
        const tipo = c.forma === 'palete' ? 'palete' : 'corpo';
        const o = { id: (this._obstId = (this._obstId || 0) + 1), tipo, x, y, r: tipo === 'palete' ? 0.6 : 0.1 };
        o.pts = tipo === 'palete' ? pontosRet(x - 0.6, y - 0.4, x + 0.6, y + 0.4, 0.1) : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + 0.1 * Math.cos(i * Math.PI / 4), y + 0.1 * Math.sin(i * Math.PI / 4)]);
        if (Math.abs(x - a.x) < HL + 0.2 && Math.abs(y - a.y) < HL + 0.2) return nao('Não coloque o obstáculo em cima do AMR.');
        P.obst.push(o); if (P.obst.length > 6) P.obst.shift();
        return ok({ id: o.id });
      }
      case 'falha':
        if (c.k === 'qrRuim') this.falhas.qrRuim = c.v | 0;
        else if (c.k === 'scannerSujo') this.falhas.scannerSujo = !!c.v;
        else if (c.k === 'wifi') { a.wifi = !c.v; this._ev(a.wifi ? 'Wi-Fi do AMR restabelecido.' : 'Wi-Fi do AMR caiu: o Fleet mostra o robô offline.', 'aviso'); }
        else if (c.k === 'estopExterno') { a.estopExterno = !!c.v; if (a.estopExterno && a.energia === 'on') { a.precisaReset = true; this._fala('emergOn'); this._ev('AMR: parada de emergência externa (interface X21).', 'erro'); } }
        else return nao('falha desconhecida');
        return ok();
      case 'bateria': a.soc = lim(+c.v, 0, 100); return ok();
      case 'escalaBateria': this.cfg.escalaBateria = lim(+c.v || 1, 1, 600); this._gravar(); return ok();
      case 'massaExtra': { const r = this.rackPorCodigo(String(c.rack)); if (!r) return nao('rack não encontrado'); r.massaExtra = lim(+c.v || 0, 0, 800); return ok(); }
      case 'nivelRack': { const r = this.rackPorCodigo(String(c.rack)); if (!r) return nao('rack não encontrado'); r.nivel = lim(+c.v, 0, 1); return ok(); }
      case 'reiniciarPlanta': this.reiniciarPlanta(false); return ok();
      case 'cfgRede': for (const k of ['ipClp', 'portaClp', 'unitId', 'pollMs']) if (k in c) this.cfg[k] = k === 'ipClp' ? String(c[k]).trim() : (c[k] | 0); this.cfg.pollMs = lim(this.cfg.pollMs, 200, 5000); this._gravar(); return ok();
      // ---- Fleet (botões da tela = mesma coisa que a API)
      case 'fleet': return this.fleet.comando(c);
      // ---- atalho só para os testes automáticos (não existe na tela)
      case '_pronto': a.energia = 'on'; a.modo = 'AUT'; a.chave = 'AUT'; this._lerQR(); a.localizado = true; if (c.soc != null) a.soc = c.soc; return ok();
      default: return nao(`comando desconhecido: ${c.tipo}`);
    }
  }
  _trocarModo(m) {
    const a = this.amr;
    this.pararNoLugar(); a.appCase = 0; a.freioSolto = false; a.obst = false;
    a.modo = null; this._lerQR();
    a.modo = m;
    if (m === 'AUT') {
      a.localizado = a.sobreQR; this._fala('auto');
      this._ev(a.localizado ? 'AMR em modo automático, posicionado: aguardando comandos do KUKA.AMR Fleet.' : 'AMR em modo automático, mas NÃO posicionado: leve-o até um código QR de piso com o controle remoto.', a.localizado ? 'info' : 'aviso');
      this.fleet.aoRoboOnline();
    } else { if (m === 'MAN') { this._fala('manut'); this._ev('AMR em modo de manutenção (T1/T2): offline no Fleet, comandado pelo controle remoto com fio. Scanners anulados.', 'aviso'); } this.fleet.aoRoboOffline(); }
  }
  _gravar() { this.aoGravar(this.paraGravar()); }
  paraGravar() { return { cfg: this.cfg, fleet: this.fleet.paraGravar(), slam: this.slam.paraGravar() }; }

  // ================================================================== fita de LED (manual 2.2.13)
  led() {
    const a = this.amr;
    if (a.energia === 'off' || a.energia === 'standby') return { cor: 'apagada', modo: 'fixo', txt: 'Desligada' };
    if (a.energia === 'boot') return { cor: 'amarela', modo: 'fixo', txt: 'Inicialização não está completa' };
    if (!a.luzes.fita) return { cor: 'apagada', modo: 'fixo', txt: 'Fitas de LED desligadas no touchscreen' };
    if (this.emergencia() || a.bumper) return { cor: 'vermelha', modo: 'fixo', txt: a.bumper ? 'Parada acionada pelo para-choque' : 'Parada de emergência' };
    if (a.paradaSeg) return { cor: 'vermelha', modo: 'fixo', txt: 'Parada de segurança (campo de proteção)' };
    if (a.precisaReset) return { cor: 'amarela', modo: 'flash', txt: 'Necessário reset para eliminar erros' };
    if (a.modo === 'FREIO' && a.freioSolto) return { cor: 'vermelha', modo: 'pisca', txt: 'Modo de liberação do freio' };
    if (a.erro) return { cor: 'vermelha', modo: 'pisca', txt: 'Parada para aviso anormal' };
    if (a.modo === null || a.modo === 'FREIO') return { cor: 'amarela', modo: 'fixo', txt: 'Aguardando a confirmação do modo (botão Iniciar)' };
    if (a.modo === 'MAN') return a.sobreQR && Math.abs(a.v) < 0.005 && Math.abs(a.w) < 0.005 ? { cor: 'branca', modo: 'fixo', txt: 'Posicionada sobre um código QR de piso' } : { cor: 'amarela', modo: 'pisca', txt: 'Modo de manutenção' };
    if (a.appCase) return { cor: 'amarela-branca', modo: 'pisca', txt: `Caso especial de segurança ativado (AppCase ${a.appCase})` };
    if (a.obst) return { cor: 'roxa', modo: 'fixo', txt: 'Obstáculo detectado na trajetória' };
    if (a.carregando) return { cor: 'verde', modo: 'pulsa', txt: 'Carregando' };
    if (Math.abs(a.v) > 0.01 || Math.abs(a.w) > 0.01 || this.liftEmMovimento()) return { cor: 'verde', modo: 'pisca', txt: Math.abs(a.w) > 0.05 && Math.abs(a.v) < 0.02 ? (a.w > 0 ? 'Virando à direita' : 'Virando à esquerda') : 'Operação normal' };
    return a.localizado ? { cor: 'verde', modo: 'fixo', txt: 'Modo automático · inativo · posicionada' } : { cor: 'azul', modo: 'fixo', txt: 'Modo automático · inativo · não posicionada' };
  }
  // indicadores da bateria (manual 2.2.7, Fig. 2-20): 6 LEDs
  ledsBateria() { const s = this.amr.soc; return [s < 5 ? 'pisca1' : 'off', s < 5 ? 'pisca2' : 'on', s > 20, s > 40, s > 60, s > 80].map((v) => (v === true ? 'on' : v === false ? 'off' : v)); }

  // ================================================================== retrato para a tela
  retrato() {
    const a = this.amr, P = this.planta, campo = this.campoAtual(), r3 = (v) => Math.round(v * 1000) / 1000;
    return {
      t: r3(this.t), kmp: { comp: KMP.comp, larg: KMP.larg, alt: KMP.alt },
      amr: {
        x: r3(a.x), y: r3(a.y), th: Math.round(a.th * 1e4) / 1e4, v: r3(a.v), w: r3(a.w), energia: a.energia, tBoot: r3(a.tBoot), chave: a.chave, modo: a.modo, freioSolto: a.freioSolto,
        estop: a.estop, estopExterno: a.estopExterno, emerg: this.emergencia(), precisaReset: a.precisaReset, tReset: r3(a.tReset), bumper: a.bumper, campo: a.campo, paradaSeg: a.paradaSeg, obst: a.obst,
        dObst: a.dObst > 9 ? null : r3(a.dObst), localizado: a.localizado, noAtual: a.noAtual, ultimoNo: a.ultimoNo, sobreQR: a.sobreQR,
        lift: r3(a.lift), liftAlvo: r3(a.liftAlvo), rack: a.rack, comCarga: a.comCarga, soc: Math.round(a.soc * 100) / 100, carregando: a.carregando, tensao: Math.round(a.tensao * 100) / 100, corrente: Math.round(a.corrente * 100) / 100,
        tempE: Math.round(a.tempE * 10) / 10, tempD: Math.round(a.tempD * 10) / 10, tempLift: Math.round(a.tempLift * 10) / 10, odometro: Math.round(a.odometro * 10) / 10, horas: Math.round(a.horas), liftVezes: a.liftVezes, giros: a.giros, ciclosCarga: a.ciclosCarga,
        appCase: a.appCase, tAppCase: Math.round(a.tAppCase), erro: a.erro, wifi: a.wifi, volume: a.volume, idioma: a.idioma, luzes: a.luzes, pend: a.pend, fala: a.fala,
        campo_: { nivel: campo.nivel, frente: campo.frente, lateral: campo.lateral, tipo: campo.tipo, re: a.v < -0.005 || !!(this.rota && this.rota.tr && this.rota.tr.re && this.rota.fase === 'andar') },
        led: this.led(), ledsBat: this.ledsBateria(), rota: this.rota ? { fase: this.rota.fase, nos: this.rota.lista.slice(Math.max(0, this.rota.i)).flatMap((t) => t.nos.map((k) => k.n)) } : null,
      },
      planta: {
        racks: P.racks.map((r) => ({ codigo: r.codigo, modelo: r.modelo, no: r.no, x: r3(r.x), y: r3(r.y), th: Math.round(r.th * 1e4) / 1e4, nivel: r3(r.nivel), erguido: r.erguido, massa: Math.round(this.massaRack(r)) })),
        linha: { ligada: P.linha.ligada, produtos: P.linha.produtos.map((p) => ({ x: r3(p.x), ok: p.ok })), montados: P.linha.montados, semKit: P.linha.semKit, tParada: Math.round(P.linha.tParada), travado: P.linha.travado },
        inj: { habilitada: P.inj.habilitada, molde: r3(P.inj.molde), pecas: P.inj.pecas.map((p) => r3(p.s)), produzidas: P.inj.produzidas, noChao: P.inj.noChao },
        cel: { habilitado: P.cel.habilitado, tMaq: Math.round(P.cel.tMaq || 0), fase: P.cel.fase, p: r3(P.cel.p), idx: P.cel.idx, feitas: P.cel.feitas, falha: P.cel.falha, cortinaLivre: P.cel.cortinaLivre, muting: P.cel.muting, mutingInseguro: P.cel.mutingInseguro },
        porta: { pos: r3(P.porta.pos), falha: P.porta.falha, sinal: P.porta.sinal, fotocelulaLivre: !!P.porta.fotocelulaLivre, local: P.porta.local || null },
        carregador: Object.assign({}, P.carregador, { tensao: Math.round(P.carregador.tensao * 10) / 10, corrente: Math.round(P.carregador.corrente * 10) / 10, tempo: Math.round(P.carregador.tempo), ah: Math.round(P.carregador.ah * 100) / 100, kwh: Math.round(P.carregador.kwh * 1000) / 1000, temp: Math.round(P.carregador.temp) }),
        painel: P.painel, obst: P.obst.map((o) => ({ id: o.id, tipo: o.tipo, x: o.x, y: o.y })), pessoas: P.pessoas.map((o) => ({ id: o.id, x: r3(o.x), y: r3(o.y) })),
      },
      clp: { conectado: this.clpConectado, saidas: this.clp, entradas: this.saidasParaClp() },
      slam: this.slam.retrato(),
      fleet: this.fleet.retrato(), falhas: Object.assign({}, this.falhas, { wifi: !a.wifi, estopExterno: a.estopExterno }), cfg: this.cfg, eventos: this.eventos.slice(-25),
    };
  }
}

module.exports = { Nucleo, KMP, CAMPOS, APPCASE, FALAS, FOLGA_RACK };
