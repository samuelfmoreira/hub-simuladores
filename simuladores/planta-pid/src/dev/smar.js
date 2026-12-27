// [Planta piloto de controle PID] cópia sem mudança de smar-4a20/src/instrumentos.js (simulador "Instrumentação 4–20 mA Smar" do HUB): LD301, TT301 e FY301 com ajuste local.
/**
 * INSTRUMENTOS — modelos dos equipamentos Smar da linha 301 (HART / 4–20 mA):
 *
 *   LD301  transmissor de pressão / nível / vazão      (saída 4–20 mA)
 *   TT301  transmissor de temperatura (Pt100)          (saída 4–20 mA)
 *   FY301  posicionador de válvula                      (ENTRADA 4–20 mA)
 *
 * O que foi tirado da documentação da Smar (site e manuais LD301 / FY301):
 *   - malha a 2 fios 4–20 mA conforme NAMUR NE43: saturação em 3,8 e 20,5 mA,
 *     alarme de falha em 3,6 mA (baixa) ou 21,0 mA (alta), à escolha do usuário;
 *   - amortecimento (DAMP) de 0 a 128 s;
 *   - funções do LD301: LINEAR, SQR (raiz quadrada, para vazão por ΔP), SQR3, SQR5;
 *   - indicador LCD de 4½ dígitos numéricos + 5 caracteres alfanuméricos;
 *   - ajuste local com a chave magnética nos orifícios Z (percorre) e S (atua);
 *   - LD301: árvore SIMUL · CONF (LCD_1, LCD_2, RANGE, FUNCT) · TRIM · QUIT;
 *   - FY301: precisa de 3,8 mA para funcionar; na falta do sinal a saída OUT1 vai a zero;
 *     itens SP%, MODE, CHAR, AIR_T, SETUP, TR, TIME, KP; mensagem FAIL MOVE.
 * A árvore do TT301 segue o mesmo padrão da linha 301 (simplificada).
 */
'use strict';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Ruído de medição com gerador próprio (mulberry32): o núcleo é determinístico e pode ser testado.
let semente = 0x2F6E2B1;
function aleatorio() { semente = (semente + 0x6D2B79F5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function gauss() { return (aleatorio() + aleatorio() + aleatorio() + aleatorio() - 2) * 0.87; }

// ------------------------------------------------------------ unidades
// Pressão: fator a partir de mmH2O.  Temperatura: funções a partir de °C.
const UN_PRESSAO = { mmH2O: 1, mH2O: 1e-3, inH2O: 0.0393701, kPa: 0.00980665, mbar: 0.0980665, bar: 9.80665e-5, psi: 0.00142233, 'kgf/cm2': 1e-4 };
const UN_TEMP = {
  '°C': { de: c => c, para: v => v },
  '°F': { de: c => c * 1.8 + 32, para: v => (v - 32) / 1.8 },
  K: { de: c => c + 273.15, para: v => v - 273.15 },
};

/** Formata um número para o LCD de 4½ dígitos (máx. ±19999). */
function fmtLcd(v, casas = 2) {
  if (v == null || !Number.isFinite(v)) return '----';
  let c = casas;
  while (c > 0 && Math.abs(v) * 10 ** c >= 19999.5) c--;
  if (Math.abs(v) >= 19999.5) return v > 0 ? 'OFL' : '-OFL';
  return v.toFixed(c);
}

// ============================================================ AJUSTE LOCAL
/**
 * Máquina de estados do ajuste local com chave magnética.
 *   Z — entra na árvore e PERCORRE as opções do ramo atual;
 *   S — ATUA na opção mostrada (entra no ramo, incrementa, grava…).
 * Tipos de item: menu · op (grava e volta) · acao · valor (▲ ▼ SAVE ESC) · esc · quit
 */
class AjusteLocal {
  constructor(raizFn) { this.raizFn = raizFn; this.sair(); }

  sair() { this.ativo = false; this.pilha = []; this.flash = null; this.ocioso = 0; }
  get quadro() { return this.pilha[this.pilha.length - 1]; }
  abrir(itens, extra = {}) { this.pilha.push({ itens, i: 0, ...extra }); }
  piscar(txt) { this.flash = { txt, t: 1.3 }; }

  tick(dt) {
    if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
    if (this.ativo && (this.ocioso += dt) > 90) this.sair();     // sem chave por 90 s: volta à monitoração
  }

  Z() {
    this.ocioso = 0;
    if (!this.ativo) { this.ativo = true; this.pilha = []; this.abrir(this.raizFn()); return; }
    const q = this.quadro;
    q.i = (q.i + 1) % q.itens.length;
    q.rep = 0;
  }

  S(repetido = false) {
    if (!this.ativo) return;
    this.ocioso = 0;
    const q = this.quadro, it = q.itens[q.i];
    switch (it.t) {
      case 'menu': {
        const itens = it.itens();
        this.abrir(itens);
        const atual = itens.findIndex(x => x.atual);
        if (atual >= 0) this.quadro.i = atual;
        break;
      }
      case 'esc': this.pilha.pop(); if (!this.pilha.length) this.sair(); break;
      case 'quit': this.sair(); break;
      case 'acao': this.piscar(it.fn() || 'DONE'); break;
      case 'op': it.fn(); this.pilha.pop(); this.piscar('SAVED'); break;
      case 'valor':
        this.abrir([
          { t: 'inc', r: it.r, seta: 'cima' }, { t: 'dec', r: it.r, seta: 'baixo' },
          { t: 'save', r: 'SAVE' }, { t: 'esc', r: 'ESC' },
        ], { tmp: it.get(), val: it });
        break;
      case 'inc': case 'dec': {
        q.rep = repetido ? (q.rep || 0) + 1 : 0;                        // chave mantida no orifício: acelera
        const mult = q.rep > 25 ? 50 : q.rep > 8 ? 10 : 1;
        q.tmp = clamp(q.tmp + (it.t === 'inc' ? 1 : -1) * q.val.passo * mult, q.val.min, q.val.max);
        q.tmp = Math.round(q.tmp / q.val.passo) * q.val.passo;
        break;
      }
      case 'save': { const erro = q.val.set(q.tmp); this.pilha.pop(); this.piscar(erro || 'SAVED'); break; }
    }
  }

  /** O que o LCD mostra enquanto o ajuste local está ativo. */
  tela() {
    if (this.flash) return { num: '', alfa: this.flash.txt, menu: true };
    if (!this.ativo) return null;
    const q = this.quadro, it = q.itens[q.i];
    const num = q.val ? fmtLcd(q.tmp, q.val.casas ?? 1) : (it.num ? it.num() : '');
    return { num, alfa: it.r, seta: it.seta || null, menu: true, repetir: it.t === 'inc' || it.t === 'dec' };
  }
}

/**
 * CHAVE MAGNÉTICA — comportamento do instrumento real: a chave é COLOCADA no orifício e fica lá.
 *   Ajuste local COMPLETO: em Z as opções vão passando sozinhas; tire a chave na opção desejada e
 *                          coloque em S para atuar. Em ▲/▼, S mantido incrementa cada vez mais rápido.
 *   Ajuste local SIMPLES (jumper de fábrica): Z por ~2 s = zero com referência; S por ~2 s = span com referência.
 *   Proteção de escrita (jumper): nada é alterado.
 * Os tempos (1,4 s por opção; 2 s no ajuste simples) são aproximados.
 */
const ChaveMagnetica = {
  modoLocal() { return this.protecaoEscrita ? 'protegido' : (this.ajusteLocal || 'completo'); },
  colocarChave(c) {
    this.chave = (c === 'Z' || c === 'S') ? c : null;
    this.tChave = 0; this.nChave = 0; this.feitoSimples = false;
    if (!this.chave || !this.ligado) return;
    if (this.modoLocal() === 'completo') { if (this.chave === 'Z') this.menu.Z(); else this.menu.S(false); }
  },
  tickChave(dt) {
    if (!this.chave || !this.ligado) return;
    this.tChave += dt;
    const modo = this.modoLocal();
    if (modo === 'completo') {
      if (this.chave === 'Z') { if (this.tChave >= 1.4) { this.tChave = 0; this.menu.Z(); } }
      else if (this.menu.tela()?.repetir && this.tChave >= (this.nChave === 0 ? 0.6 : this.nChave > 5 ? 0.08 : 0.2)) { this.tChave = 0; this.nChave++; this.menu.S(true); }
    } else if (!this.feitoSimples && this.tChave >= (modo === 'simples' ? 2 : 0.4)) {
      this.feitoSimples = true;
      this.menu.piscar(modo === 'simples' && this.ajusteSimples ? this.ajusteSimples(this.chave) : modo === 'protegido' ? 'PROT' : 'LOCK');
    }
  },
};

const ESC = { t: 'esc', r: 'ESC' };
/** Ramo de escolha: lista as opções; S grava a opção mostrada. */
function escolha(r, opcoes, get, set, rotulo = o => String(o)) {
  return { t: 'menu', r, itens: () => [...opcoes.map(o => ({ t: 'op', r: rotulo(o), atual: get() === o, fn: () => set(o) })), ESC] };
}

// ============================================================ BASE DOS TRANSMISSORES
class Transmissor {
  constructor(fixo, cfgFabrica, cfgComissionado) {
    Object.assign(this, fixo);
    this.cfgFabrica = cfgFabrica;
    this.cfgComissionado = cfgComissionado;
    this.CAMPOS = Object.keys(cfgFabrica);
    Object.assign(this, cfgComissionado);
    this.falha = null;          // falha injetada pelo instrutor
    this.simul = null;          // corrente fixa do teste de malha (SIMUL)
    this.pv = 0; this.pct = 0; this.out = 0; this.mA = 4;
    this.ligado = true; this.sat = false; this.sfail = false;
    this.relogio = 0;
    this.menu = new AjusteLocal(() => this.arvore());
  }

  exportar() { return Object.fromEntries(this.CAMPOS.map(k => [k, this[k]])); }
  importar(c) { for (const k of this.CAMPOS) if (c && c[k] !== undefined) this[k] = c[k]; }
  fabrica() { Object.assign(this, this.cfgFabrica); this.simul = null; this.chave = null; this.menu.sair(); }
  comissionar() { Object.assign(this, this.cfgComissionado); this.simul = null; this.falha = null; this.chave = null; this.menu.sair(); }

  /** Converte % da faixa em corrente, aplicando NE43. */
  corrente(out) {
    let mA = 4 + 0.16 * out;
    this.sat = mA < 3.8 || mA > 20.5;
    mA = clamp(mA, 3.8, 20.5);                               // saturação
    if (this.sfail) mA = this.falhaAlta ? 21.0 : 3.6;        // alarme de falha
    if (this.simul != null) mA = this.simul;                 // teste de malha
    // limitação de carga: fonte − carga de 250 Ω precisa deixar 12 V nos bornes do transmissor
    this.vFonte = this.falha === 'fonte' ? 14 : 24;
    const iMax = Math.max((this.vFonte - 12) / 250 * 1000, 0);
    this.limitado = mA > iMax;
    return this.limitado ? iMax : mA;
  }

  validarFaixa(lrv, urv) {
    if (lrv < this.lrl || lrv > this.url || urv < this.lrl || urv > this.url) return 'LIMIT';
    if (Math.abs(urv - lrv) < this.spanMin) return 'SPAN';
    return null;
  }
  setLrv(v) { const e = this.validarFaixa(v, this.urv); if (!e) this.lrv = v; return e; }
  setUrv(v) { const e = this.validarFaixa(this.lrv, v); if (!e) this.urv = v; return e; }

  /** ZERO com referência: o valor aplicado agora passa a ser 4 mA; o span é mantido. */
  zeroComReferencia() {
    const span = this.urv - this.lrv;
    const lrv = this.pv, urv = Math.min(lrv + span, this.url);
    const e = this.validarFaixa(lrv, urv);
    if (e) return e;
    this.lrv = lrv; this.urv = urv;
    return 'DONE';
  }
  /** SPAN com referência: o valor aplicado agora passa a ser 20 mA. */
  spanComReferencia() { return this.setUrv(this.pv) || 'DONE'; }
  /** Ajuste local simples: Z = zero, S = span (sempre com referência). */
  ajusteSimples(chave) { const r = chave === 'Z' ? this.zeroComReferencia() : this.spanComReferencia(); return r === 'DONE' ? (chave === 'Z' ? 'ZERO' : 'SPAN') : r; }

  /** Configuração vinda do configurador: os jumpers são de hardware; o resto respeita a proteção de escrita. */
  configurarSeguro(campo, valor) {
    if (campo === 'ajusteLocal') { if (!['simples', 'completo', 'desabilitado'].includes(valor)) return 'JUMPER'; this.ajusteLocal = valor; this.menu.sair(); return null; }
    if (campo === 'protecaoEscrita') { this.protecaoEscrita = !!valor; this.menu.sair(); return null; }
    if (this.protecaoEscrita) return 'PROT';
    return this.configurar(campo, valor);
  }

  ramoSimul() {
    return {
      t: 'menu', r: 'SIMUL', itens: () => [
        ...[4, 8, 12, 16, 20].map(v => ({ t: 'acao', r: 'mA', num: () => fmtLcd(v, 2), fn: () => { this.simul = v; return 'FIX'; } })),
        { t: 'op', r: 'OFF', fn: () => { this.simul = null; } }, ESC,
      ],
    };
  }

  /** Tela do LCD: alterna LCD_1 e LCD_2 a cada 3 s; mensagens de diagnóstico têm prioridade. */
  tela() {
    if (!this.ligado) return { num: '', alfa: '', apagado: true };
    const m = this.menu.tela();
    if (m) return m;
    const qual = (this.lcd2 !== 'NONE' && Math.floor(this.relogio / 3) % 2) ? this.lcd2 : this.lcd1;
    const [valor, casas, alfa] = this.variavel(qual);
    const t = { num: fmtLcd(valor, casas), alfa, fix: this.simul != null };
    const pisca = Math.floor(this.relogio * 1.5) % 2;
    if (this.sfail && pisca) t.alfa = this.msgFalha;
    else if (this.sat && pisca) t.alfa = 'SAT';
    return t;
  }

  resumo() {
    return {
      tag: this.tag, tipo: this.tipo, modelo: this.modelo, desc: this.desc,
      mA: this.mA, pct: this.pct, out: this.out, pv: this.pv, ligado: this.ligado,
      sat: this.sat, sfail: this.sfail, falha: this.falha, simul: this.simul,
      lcd: this.tela(), cfg: this.exportar(), lim: { lrl: this.lrl, url: this.url, spanMin: this.spanMin },
      chave: this.chave || null, modoLocal: this.modoLocal(), limitado: !!this.limitado,
      // o que o multímetro mede: fonte 24 Vcc, carga de 250 Ω no cartão do CLP
      malha: { vFonte: this.vFonte || 24, rCarga: 250, vCarga: this.mA * 0.25,
        vBornes: this.falha === 'fio' ? 0 : this.falha === 'invertido' ? -(this.vFonte || 24) : (this.vFonte || 24) - this.mA * 0.25 },
    };
  }
}

// ============================================================ LD301 — pressão / nível / vazão
class LD301 extends Transmissor {
  constructor(fixo, fab, com) { super({ tipo: 'LD301', msgFalha: 'SFAIL', ...fixo }, fab, com); }

  fator() { return UN_PRESSAO[this.unidade] || 1; }

  /** Função de transferência: % da pressão → % da saída. */
  funcao(pct) {
    const x = clamp(pct, -2, 110);
    if (this.func === 'LINEAR') return x;
    if (x <= 0) return 0;
    const y = this.func === 'SQR' ? 10 * Math.sqrt(x) : this.func === 'SQR3' ? 0.1 * Math.sqrt(x ** 3) : 0.001 * Math.sqrt(x ** 5);
    return (this.func === 'SQR' && y < this.corte) ? 0 : y;      // corte de baixa vazão
  }

  /** @param {number} dt @param {number} x pressão aplicada ao sensor (mmH2O) @param {number} dtReal */
  step(dt, x, dtReal) {
    this.relogio += dtReal; this.menu.tick(dtReal); this.tickChave(dtReal);
    if (this.falha === 'fio' || this.falha === 'invertido') { this.ligado = false; this.mA = 0; this.menu.sair(); return; }   // malha aberta ou polaridade invertida (protegido): sem corrente
    this.ligado = true;
    let s = x;
    if (this.falha === 'entupido') { if (this._preso == null) this._preso = x; s = this._preso; } else this._preso = null;
    if (this.falha === 'deriva') s += this.url * 0.012;          // deriva de zero do sensor
    s += gauss() * this.ruido * (1 + Math.abs(x) / this.url * 4);
    s -= this.trimZero;                                          // correção do ZTRIM
    s = clamp(s, this.lrl * 1.1, this.url * 1.1);
    const tau = this.damp + 0.1;                                 // + resposta intrínseca do sensor
    this.pv += (s - this.pv) * (1 - Math.exp(-dt / tau));
    this.pct = (this.pv - this.lrv) / (this.urv - this.lrv) * 100;
    this.out = this.funcao(this.pct);
    this.sfail = this.falha === 'sensor';
    this.mA = this.corrente(this.out);
  }

  variavel(v) {
    switch (v) {
      case 'ImA': return [this.mA, 2, 'mA'];
      case 'OUT%': return [this.out, 1, '%'];
      case 'PV%': return [this.pct, 1, 'PV%'];
      case 'PV': if (this.pvUser) return [this.out / 100 * this.pvUser.max, 2, this.pvUser.un]; // unidade do usuário
      // sem unidade do usuário, PV = pressão
      default: return [this.pv * this.fator(), 2, this.unidade.slice(0, 5)];
    }
  }

  arvore() {
    const f = () => this.fator();
    const passo = () => (this.unidade === 'mmH2O' ? 1 : this.unidade === 'inH2O' || this.unidade === 'mbar' ? 0.1 : 0.01);
    const casas = () => (this.unidade === 'mmH2O' ? 0 : this.unidade === 'bar' || this.unidade === 'kgf/cm2' || this.unidade === 'psi' ? 3 : 2);
    const vars = ['PV', 'PV%', 'OUT%', 'PRES', 'ImA'];
    const faixa = (r, get, set) => ({
      t: 'valor', r, num: () => fmtLcd(get() * f(), casas()), get: () => get() * f(), set: v => set(v / f()),
      passo: passo(), min: this.lrl * f(), max: this.url * f(), casas: casas(),
    });
    return [
      this.ramoSimul(),
      {
        t: 'menu', r: 'CONF', itens: () => [
          escolha('LCD_1', vars, () => this.lcd1, v => { this.lcd1 = v; }),
          escolha('LCD_2', [...vars, 'NONE'], () => this.lcd2, v => { this.lcd2 = v; }),
          {
            t: 'menu', r: 'RANGE', itens: () => [
              escolha('UNIT', Object.keys(UN_PRESSAO), () => this.unidade, v => { this.unidade = v; }, u => u.slice(0, 5)),
              { t: 'acao', r: 'ZERO', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.zeroComReferencia() },
              { t: 'acao', r: 'SPAN', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.spanComReferencia() },
              faixa('LRV', () => this.lrv, v => this.setLrv(v)),
              faixa('URV', () => this.urv, v => this.setUrv(v)),
              { t: 'valor', r: 'DAMP', num: () => fmtLcd(this.damp, 1), get: () => this.damp, set: v => { this.damp = v; }, passo: 0.1, min: 0, max: 128, casas: 1 },
              ESC,
            ],
          },
          escolha('FUNCT', ['LINEAR', 'SQR', 'SQR3', 'SQR5'], () => this.func, v => { this.func = v; }),
          ESC,
        ],
      },
      { t: 'menu', r: 'TRIM', itens: () => [{ t: 'acao', r: 'ZTRIM', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.ztrim() }, ESC] },
      { t: 'quit', r: 'QUIT' },
    ];
  }

  /** ZTRIM: zera a leitura do sensor (só faça com pressão ZERO aplicada). */
  ztrim() { this.trimZero += this.pv; this.pv = 0; return 'DONE'; }

  configurar(campo, valor) {
    const n = Number(valor);
    switch (campo) {
      case 'lrv': return this.setLrv(n / this.fator());
      case 'urv': return this.setUrv(n / this.fator());
      case 'damp': if (!(n >= 0 && n <= 128)) return 'LIMIT'; this.damp = n; return null;
      case 'unidade': if (!UN_PRESSAO[valor]) return 'UNIT'; this.unidade = valor; return null;
      case 'func': if (!['LINEAR', 'SQR', 'SQR3', 'SQR5'].includes(valor)) return 'FUNCT'; this.func = valor; return null;
      case 'lcd1': case 'lcd2': this[campo] = valor; return null;
      case 'falhaAlta': this.falhaAlta = !!valor; return null;
      case 'simul': this.simul = valor === null || valor === '' ? null : clamp(n, 3.6, 21); return null;
      case 'ztrim': this.ztrim(); return null;
      case 'zero': { const r = this.zeroComReferencia(); return r === 'DONE' ? null : r; }
      case 'span': { const r = this.spanComReferencia(); return r === 'DONE' ? null : r; }
      default: return 'CAMPO';
    }
  }

  resumo() {
    const r = super.resumo();
    r.fator = this.fator(); r.unidades = Object.keys(UN_PRESSAO); r.pvUser = this.pvUser || null;
    r.funcoes = ['LINEAR', 'SQR', 'SQR3', 'SQR5']; r.vars = ['PV', 'PV%', 'OUT%', 'PRES', 'ImA'];
    r.falhas = [['fio', 'Fio da malha rompido'], ['invertido', 'Polaridade invertida'], ['fonte', 'Fonte da malha fraca (14 V)'], ['sensor', 'Falha do sensor (SFAIL)'], ['deriva', 'Deriva de zero'], ['entupido', 'Tomada de impulso entupida']];
    return r;
  }
}

// ============================================================ TT301 — temperatura (Pt100)
class TT301 extends Transmissor {
  constructor(fixo, fab, com) { super({ tipo: 'TT301', msgFalha: 'BURN', ...fixo }, fab, com); }

  un() { return UN_TEMP[this.unidade] || UN_TEMP['°C']; }

  /** @param {number} dt @param {number} T temperatura na ponta do Pt100 (°C) */
  step(dt, T, dtReal) {
    this.relogio += dtReal; this.menu.tick(dtReal); this.tickChave(dtReal);
    if (this.falha === 'fio' || this.falha === 'invertido') { this.ligado = false; this.mA = 0; this.menu.sair(); return; }
    this.ligado = true;
    let s = T + gauss() * this.ruido;
    if (this.fios === 2) s += 3.1;                               // 2 fios: a resistência do cabo (≈1,2 Ω) entra na medição
    if (this.falha === 'deriva') s += 4;                         // mau contato na borneira: resistência a mais
    s = clamp(s, this.lrl, this.url);
    const tau = this.damp + 0.2;
    this.pv += (s - this.pv) * (1 - Math.exp(-dt / tau));
    this.pct = (this.pv - this.lrv) / (this.urv - this.lrv) * 100;
    this.out = clamp(this.pct, -2, 110);
    this.sfail = this.falha === 'sensor';                        // Pt100 aberto → burnout
    this.mA = this.corrente(this.out);
  }

  variavel(v) {
    switch (v) {
      case 'ImA': return [this.mA, 2, 'mA'];
      case 'OUT%': return [this.out, 1, '%'];
      default: return [this.un().de(this.pv), 1, this.unidade];
    }
  }

  arvore() {
    const u = () => this.un();
    const vars = ['PV', 'OUT%', 'ImA'];
    const faixa = (r, get, set) => ({
      t: 'valor', r, num: () => fmtLcd(u().de(get()), 1), get: () => u().de(get()), set: v => set(u().para(v)),
      passo: 0.5, min: u().de(this.lrl), max: u().de(this.url), casas: 1,
    });
    return [
      this.ramoSimul(),
      {
        t: 'menu', r: 'CONF', itens: () => [
          escolha('LCD_1', vars, () => this.lcd1, v => { this.lcd1 = v; }),
          escolha('LCD_2', [...vars, 'NONE'], () => this.lcd2, v => { this.lcd2 = v; }),
          {
            t: 'menu', r: 'RANGE', itens: () => [
              escolha('UNIT', Object.keys(UN_TEMP), () => this.unidade, v => { this.unidade = v; }),
              faixa('LRV', () => this.lrv, v => this.setLrv(v)),
              faixa('URV', () => this.urv, v => this.setUrv(v)),
              { t: 'valor', r: 'DAMP', num: () => fmtLcd(this.damp, 1), get: () => this.damp, set: v => { this.damp = v; }, passo: 0.1, min: 0, max: 32, casas: 1 },
              ESC,
            ],
          },
          escolha('SENS', [2, 3, 4], () => this.fios, v => { this.fios = v; }, n => `PT ${n}W`),
          escolha('BURN', [true, false], () => this.falhaAlta, v => { this.falhaAlta = v; }, b => (b ? 'HIGH' : 'LOW')),
          ESC,
        ],
      },
      { t: 'quit', r: 'QUIT' },
    ];
  }

  configurar(campo, valor) {
    const n = Number(valor);
    switch (campo) {
      case 'lrv': return this.setLrv(this.un().para(n));
      case 'urv': return this.setUrv(this.un().para(n));
      case 'damp': if (!(n >= 0 && n <= 32)) return 'LIMIT'; this.damp = n; return null;
      case 'unidade': if (!UN_TEMP[valor]) return 'UNIT'; this.unidade = valor; return null;
      case 'fios': if (![2, 3, 4].includes(n)) return 'SENS'; this.fios = n; return null;
      case 'lcd1': case 'lcd2': this[campo] = valor; return null;
      case 'falhaAlta': this.falhaAlta = !!valor; return null;
      case 'simul': this.simul = valor === null || valor === '' ? null : clamp(n, 3.6, 21); return null;
      default: return 'CAMPO';
    }
  }

  resumo() {
    const r = super.resumo();
    r.unidades = Object.keys(UN_TEMP); r.vars = ['PV', 'OUT%', 'ImA'];
    r.cfgExib = { lrv: this.un().de(this.lrv), urv: this.un().de(this.urv) };
    r.falhas = [['fio', 'Fio da malha rompido'], ['invertido', 'Polaridade invertida'], ['fonte', 'Fonte da malha fraca (14 V)'], ['sensor', 'Pt100 aberto (burnout)'], ['deriva', 'Mau contato na borneira']];
    return r;
  }
}

// ============================================================ FY301 — posicionador de válvula
class FY301 {
  constructor(fixo, fab, com) {
    Object.assign(this, { tipo: 'FY301' }, fixo);
    this.cfgFabrica = fab; this.cfgComissionado = com; this.CAMPOS = Object.keys(fab);
    Object.assign(this, com);
    this.falha = null;
    this.mA = 4;            // corrente recebida do CLP
    this.sp = 0;            // setpoint em % (depois da rampa TIME)
    this.pos = 0;           // posição real da haste (%)
    this.fb = 4;            // retorno de posição 4–20 mA (ZT)
    this.ligado = false;
    this.setup = null;      // auto setup em andamento
    this.relogio = 0;
    this.menu = new AjusteLocal(() => this.arvore());
  }

  exportar() { return Object.fromEntries(this.CAMPOS.map(k => [k, this[k]])); }
  importar(c) { for (const k of this.CAMPOS) if (c && c[k] !== undefined) this[k] = c[k]; }
  fabrica() { Object.assign(this, this.cfgFabrica); this.setup = null; this.menu.sair(); }
  comissionar() { Object.assign(this, this.cfgComissionado); this.falha = null; this.setup = null; this.menu.sair(); }

  /** Caracterização de vazão: % do sinal → % de abertura pedida. */
  caracterizar(sp) {
    const x = clamp(sp, 0, 100) / 100;
    if (this.char === 'EP50') return x <= 0 ? 0 : (50 ** x - 1) / 49 * 100;       // igual porcentagem 1:50
    if (this.char === 'HY') return x * 50 / (1 + 49 * x) * 100;                  // abertura rápida (hiperbólica)
    return x * 100;                                                              // Lin
  }

  /** @param {number} dt @param {number} mA corrente de entrada vinda do CLP */
  step(dt, mA, dtReal) {
    this.relogio += dtReal; this.menu.tick(dtReal); this.tickChave(dtReal);
    if (this.falha === 'fio') mA = 0;
    this.mA = mA;
    this.ligado = mA >= 3.8;                                     // abaixo de 3,8 mA o posicionador desliga
    if (!this.ligado) { this.menu.sair(); this.setup = null; }

    // setpoint: sinal do CLP (Auto) ou valor local (Man), com a rampa TIME
    const pedido = this.modo === 'Man' ? this.spMan : (mA - 4) / 16 * 100;
    const rampa = 100 / Math.max(this.time, 0.2) * dt;
    this.sp += clamp(clamp(pedido, 0, 100) - this.sp, -rampa, rampa);

    let alvo = this.caracterizar(this.sp);
    if (!this.setupFeito) alvo = 8 + 0.78 * alvo;                // sem auto setup o curso não está calibrado
    if (this.setup) alvo = this.passoSetup(dtReal);
    const semAr = this.falha === 'ar';
    this.semAr = semAr;
    if (!this.ligado || semAr) alvo = this.arAbre ? 0 : 100;     // OUT1 a zero → a mola leva à posição de falha

    if (this.falha !== 'emperrada') {
      // servo PI interno reduzido a 1ª ordem + limite de velocidade (tempo de curso ≈ 3 s)
      const k = clamp(this.kp / 12, 0.2, 4);
      const v = clamp(k * (alvo - this.pos), -34, 34);
      this.pos = clamp(this.pos + v * dt, 0, 100);
    }
    this.desvio = Math.abs(alvo - this.pos);
    this.fb = 4 + 0.16 * this.pos;
  }

  /** Auto setup: percorre o curso em degraus para achar os batentes (encurtado: ~25 s; o real leva ~4 min). */
  passoSetup(dt) {
    const s = this.setup;
    s.t += dt;
    const etapa = Math.floor(s.t / 2);
    if (etapa >= 12) { this.setup = null; this.setupFeito = true; return this.caracterizar(this.sp); }
    return etapa <= 10 ? etapa * 10 : 0;
  }

  arvore() {
    const lig = (r, get, set, passo, min, max, casas = 1) => ({ t: 'valor', r, num: () => fmtLcd(get(), casas), get, set: v => { set(v); }, passo, min, max, casas });
    return [
      lig('SP %', () => this.spMan, v => { this.spMan = v; }, 1, 0, 100),
      escolha('MODE', ['Auto', 'Man'], () => this.modo, v => { this.modo = v; if (v === 'Man') this.spMan = Math.round(this.sp); }),
      escolha('CHAR', ['Lin', 'EP50', 'HY'], () => this.char, v => { this.char = v; }),
      escolha('AIR_T', [true, false], () => this.arAbre, v => { this.arAbre = v; }, b => (b ? 'OPEN' : 'CLOSE')),
      { t: 'acao', r: 'SETUP', fn: () => { this.setup = { t: 0 }; this.menu.sair(); return 'SETUP'; } },
      lig('TR', () => this.tr, v => { this.tr = v; }, 0.1, 0, 999),
      lig('TIME', () => this.time, v => { this.time = v; }, 1, 1, 60, 0),
      lig('KP', () => this.kp, v => { this.kp = v; }, 0.5, 0.5, 45),
      { t: 'quit', r: 'QUIT' },
    ];
  }

  tela() {
    if (!this.ligado) return { num: '', alfa: '', apagado: true };
    const m = this.menu.tela();
    if (m) return m;
    const pisca = Math.floor(this.relogio * 1.5) % 2;
    if (this.setup) return { num: fmtLcd(this.pos, 1), alfa: pisca ? 'SETUP' : '' };
    if (this.semAr && pisca) return { num: fmtLcd(this.pos, 1), alfa: 'FAIL' };
    const alterna = Math.floor(this.relogio / 3) % 2;
    return alterna ? { num: fmtLcd(this.sp, 1), alfa: 'SP %' } : { num: fmtLcd(this.pos, 1), alfa: 'PV %', man: this.modo === 'Man' };
  }

  configurar(campo, valor) {
    const n = Number(valor);
    switch (campo) {
      case 'modo': if (!['Auto', 'Man'].includes(valor)) return 'MODE'; this.modo = valor; if (valor === 'Man') this.spMan = Math.round(this.sp); return null;
      case 'spMan': this.spMan = clamp(n, 0, 100); return null;
      case 'char': if (!['Lin', 'EP50', 'HY'].includes(valor)) return 'CHAR'; this.char = valor; return null;
      case 'arAbre': this.arAbre = !!valor; return null;
      case 'time': this.time = clamp(n, 1, 60); return null;
      case 'kp': this.kp = clamp(n, 0.5, 45); return null;
      case 'tr': this.tr = clamp(n, 0, 999); return null;
      case 'setup': if (!this.ligado) return 'SEM mA'; this.setup = { t: 0 }; return null;
      default: return 'CAMPO';
    }
  }

  configurarSeguro(campo, valor) { return this.configurar(campo, valor); }

  resumo() {
    return {
      tag: this.tag, tipo: this.tipo, modelo: this.modelo, desc: this.desc, valvula: this.valvula,
      mA: this.mA, sp: this.sp, pos: this.pos, fb: this.fb, ligado: this.ligado, falha: this.falha,
      emSetup: !!this.setup, desvio: this.desvio || 0, lcd: this.tela(), cfg: this.exportar(), chave: this.chave || null, modoLocal: this.modoLocal(),
      malha: { rEntrada: 550, vBornes: this.mA * 0.55 },                 // impedância equivalente de 550 Ω (11 V a 20 mA)
      falhas: [['fio', 'Fio do sinal rompido'], ['ar', 'Falta de ar de suprimento'], ['emperrada', 'Haste emperrada']],
    };
  }
}

Object.assign(Transmissor.prototype, ChaveMagnetica);
Object.assign(FY301.prototype, ChaveMagnetica);

// ============================================================ FÁBRICA DOS INSTRUMENTOS DO SKID
function criarInstrumentos() {
  return {
    // Nível por pressão hidrostática: LD301 flangeado (faixa 2: ±50 kPa ≈ ±5099 mmH2O)
    'LIT-101': new LD301(
      { tag: 'LIT-101', modelo: 'LD301-L2 · nível flangeado', desc: 'Nível do tanque TQ-101 por pressão hidrostática', lrl: -5099, url: 5099, spanMin: 127, ruido: 1.2, corte: 6 },
      { lrv: 0, urv: 5099, damp: 0, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PV', lcd2: 'NONE', falhaAlta: false, trimZero: 0, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 2500, damp: 2, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PV', lcd2: 'ImA', falhaAlta: false, trimZero: 0, ajusteLocal: 'completo', protecaoEscrita: false },
    ),
    // Vazão por ΔP em placa de orifício: LD301 diferencial com raiz quadrada
    'FIT-102': new LD301(
      { tag: 'FIT-102', modelo: 'LD301-D2 · diferencial', desc: 'Vazão de água fria (ΔP na placa de orifício FE-102)', lrl: -5099, url: 5099, spanMin: 43, ruido: 2.5, corte: 6, pvUser: { un: 'm3/h', max: 20 } },
      { lrv: 0, urv: 5099, damp: 0, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PRES', lcd2: 'NONE', falhaAlta: false, trimZero: 0, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 2500, damp: 1, unidade: 'mmH2O', func: 'SQR', lcd1: 'PV', lcd2: 'ImA', falhaAlta: false, trimZero: 0, ajusteLocal: 'completo', protecaoEscrita: false },
    ),
    // Temperatura: TT301 com Pt100 IEC (−200…850 °C, span mínimo 10 °C)
    'TIT-103': new TT301(
      { tag: 'TIT-103', modelo: 'TT301 · Pt100 IEC', desc: 'Temperatura da água no TQ-101 (Pt100 em poço)', lrl: -200, url: 850, spanMin: 10, ruido: 0.03 },
      { lrv: -200, urv: 850, damp: 0, unidade: '°C', fios: 2, lcd1: 'PV', lcd2: 'NONE', falhaAlta: true, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 100, damp: 2, unidade: '°C', fios: 3, lcd1: 'PV', lcd2: 'ImA', falhaAlta: true, ajusteLocal: 'completo', protecaoEscrita: false },
    ),
    // Posicionadores: recebem 4–20 mA do CLP
    'FY-104': new FY301(
      { tag: 'FY-104', modelo: 'FY301 · posicionador', desc: 'Posicionador da válvula de água LV-104', valvula: 'LV-104' },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: false },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: true },
    ),
    'FY-105': new FY301(
      { tag: 'FY-105', modelo: 'FY301 · posicionador', desc: 'Posicionador da válvula de vapor TV-105', valvula: 'TV-105' },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: false },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: true },
    ),
  };
}

const reiniciarSorteio = () => { semente = 0x2F6E2B1; };   // [planta PID] cada planta nova começa o ruído do mesmo ponto (núcleo determinístico)
module.exports = { reiniciarSorteio, criarInstrumentos, LD301, TT301, FY301, fmtLcd, UN_PRESSAO, UN_TEMP };
