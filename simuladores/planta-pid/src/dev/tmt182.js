// ============================================================================
//  tmt182.js — Transmissor de cabeçote iTEMP HART TMT182
// ----------------------------------------------------------------------------
//  O TR66 em si não tem ajustes: quem tem parâmetros é o transmissor montado
//  no cabeçote. Este arquivo simula o TMT182 com os dados da Informação
//  Técnica TI078R e das Instruções Resumidas KA142R (Endress+Hauser):
//
//    entrada   RTD a 2, 3 ou 4 fios · corrente de medição 0,2 mA
//    saída     4...20 mA ou 20...4 mA · fora da faixa: linear até 3,8 / 20,5 mA
//              ruptura ou curto do sensor: <= 3,6 mA ou >= 21,0 mA (> 21,5 garantido)
//    filtro    digital de 1ª ordem, 0...100 s · offset -9,9...+9,9 K
//    partida   4 s com a saída em 3,8 mA
//    alimentação 11,5...35 V · carga máx. = (Ub - 11,5 V) / 0,022 A
//    HART      exige >= 250 Ω no laço · código de liberação 281 · reset 182
//    exatidão  Pt100: 0,2 K ou 0,08 % da faixa · resposta 1,5 s (RTD)
//    deriva    entrada 0,0015 %/K da leitura · saída 0,005 %/K da faixa
//              · 0,01 %/V de desvio de 24 V
// ============================================================================

const pt100 = require('./pt100');

// [Planta piloto de controle PID] cópia do simulador "Sensor de temperatura PT100 TR66" do HUB; a única mudança é o sorteio fixo (a planta é determinística).
let semente_ = 182182; const sorteio = () => { semente_ = (semente_ * 16807) % 2147483647; return semente_ / 2147483647; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ----------------------------------------------------------------------------
//  Tipos de sensor que o TMT182 aceita (só os de resistência; termopares e mV
//  não fazem sentido com o inserto Pt100 do TR66).
//    k       = multiplicador de R0 (Pt500 = 5 x 100 Ω)
//    lim     = limites de medição (°C, ou Ω nos tipos "resistência")
//    span    = faixa mínima configurável
//    exat    = exatidão: [K, % da faixa] (vale o maior)
//    rMax    = maior resistência que a entrada mede
// ----------------------------------------------------------------------------
const TIPOS = {
  Pt100: { nome: 'Pt100 IEC 60751 (α 0,00385)', curva: 'pt', k: 1, lim: [-200, 850], span: 10, exat: [0.2, 0.08], rMax: 400 },
  Pt500: { nome: 'Pt500 IEC 60751', curva: 'pt', k: 5, lim: [-200, 250], span: 10, exat: [0.5, 0.2], rMax: 2000 },
  Pt1000: { nome: 'Pt1000 IEC 60751', curva: 'pt', k: 10, lim: [-200, 250], span: 10, exat: [0.3, 0.12], rMax: 2000 },
  Pt100J: { nome: 'Pt100 JIS C1604 (α 0,003916)', curva: 'jis', k: 1, lim: [-200, 649], span: 10, exat: [0.2, 0.08], rMax: 400 },
  Ni100: { nome: 'Ni100 DIN 43760', curva: 'ni', k: 1, lim: [-60, 250], span: 10, exat: [0.2, 0.08], rMax: 400 },
  Ni500: { nome: 'Ni500 DIN 43760', curva: 'ni', k: 5, lim: [-60, 150], span: 10, exat: [0.5, 0.2], rMax: 2000 },
  Ni1000: { nome: 'Ni1000 DIN 43760', curva: 'ni', k: 10, lim: [-60, 150], span: 10, exat: [0.3, 0.12], rMax: 2000 },
  Ohm400: { nome: 'Resistência 10…400 Ω', curva: 'ohm', k: 1, lim: [10, 400], span: 10, exat: [0.1, 0.08], rMax: 400 },
  Ohm2000: { nome: 'Resistência 10…2000 Ω', curva: 'ohm', k: 1, lim: [10, 2000], span: 100, exat: [1.5, 0.12], rMax: 2000 },
};

// Curvas resistência -> temperatura para um sensor de 100 Ω
function jisR(t) { const A = 3.9739e-3, B = -5.870e-7, C = -4.4e-12; return 100 * (1 + A * t + B * t * t + (t < 0 ? C * (t - 100) * t * t * t : 0)); }
function niR(t) { return 100 * (1 + 5.485e-3 * t + 6.65e-6 * t * t + 2.805e-11 * t ** 4 - 2e-17 * t ** 6); }
function inverter(f, r, a, b) {            // bisseção: as curvas são sempre crescentes
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m) < r) a = m; else b = m; }
  return (a + b) / 2;
}
function converter(tipo, r) {
  const d = TIPOS[tipo], r100 = r / d.k;
  if (d.curva === 'ohm') return r;
  if (d.curva === 'pt') return pt100.temperatura(r100);
  if (d.curva === 'jis') return inverter(jisR, r100, -260, 900);
  return inverter(niR, r100, -100, 320);
}

// ---- Parâmetros de fábrica (o que o "Reset 182" restaura) -------------------
const FABRICA = {
  tipo: 'Pt100',        // tipo de sensor
  conexao: 3,           // 2, 3 ou 4 fios
  unidade: 'C',         // 'C' ou 'F'
  inicio: 0,            // início da faixa (4 mA)  — na unidade configurada
  fim: 100,             // fim da faixa (20 mA)
  comp2f: 0,            // compensação da resistência dos fios a 2 fios, 0...30 Ω
  falha: 'alto',        // 'alto' (>= 21,0 mA) ou 'baixo' (<= 3,6 mA)
  saida: '4-20',        // '4-20' ou '20-4'
  filtro: 0,            // s
  offset: 0,            // K (ou °F quando a unidade é °F)
  tag: '',              // 8 caracteres
  descritor: '',        // 16 caracteres
  endereco: 0,          // endereço HART (0 = ponto a ponto; 1...15 = multidrop, saída fixa em 4 mA)
};

// Como o transmissor chega no TR66 deste simulador: o código de pedido "H" diz
// "TMT182 (HART); faixa a especificar" — veio de fábrica já com 0...400 °C e o TAG.
const PEDIDO = { ...FABRICA, fim: 400, tag: 'TT-101', descritor: 'SAIDA FORNO H101' };

const emC = (v, un) => (un === 'F' ? (v - 32) / 1.8 : v);
const deC = (v, un) => (un === 'F' ? v * 1.8 + 32 : v);

class TMT182 {
  constructor(salvo = {}) {
    this.p = { ...PEDIDO, ...salvo };
    this.bloqueado = false;            // proteção contra escrita (código 281 libera)
    this.sim = { ativa: false, mA: 12 };
    this.cfgAlterada = false;          // bits do "estado do dispositivo" HART
    this.partidaFria = true;
    // "Personalidade" deste exemplar: onde ele cai dentro das tolerâncias.
    this.kExat = sorteio() - 0.5;
    this.kEnt = sorteio() * 1.6 - 0.8;
    this.kSai = sorteio() * 1.6 - 0.8;
    this.serie = 'H' + String(Math.floor(1e8 + sorteio() * 9e8));
    this.energizar();
    this.s = {};
  }

  energizar() { this.partidaFria = true; this.tLigado = 0; this.pvFiltro = null; this.rMedFiltro = null; this.pvMin = null; this.pvMax = null; }

  ehTemperatura() { return TIPOS[this.p.tipo].curva !== 'ohm'; }
  unidadeTexto() { return this.ehTemperatura() ? (this.p.unidade === 'F' ? '°F' : '°C') : 'Ω'; }

  // Limites do sensor na unidade em uso
  limites() {
    const d = TIPOS[this.p.tipo];
    if (!this.ehTemperatura()) return { min: d.lim[0], max: d.lim[1], span: d.span };
    const k = this.p.unidade === 'F' ? 1.8 : 1;
    return { min: deC(d.lim[0], this.p.unidade), max: deC(d.lim[1], this.p.unidade), span: d.span * k };
  }

  // --------------------------------------------------------------------------
  //  Escrita de um parâmetro (o que o comunicador HART faz ao "Enviar")
  // --------------------------------------------------------------------------
  escrever(nome, valor) {
    const p = this.p;
    // Cada recusa leva o "código de resposta" HART que o transmissor devolveria:
    //   2 seleção inválida · 3 valor muito grande · 4 valor muito pequeno · 7 protegido contra escrita
    //   comando 35 (faixa): 9/10 início alto/baixo · 11/12 fim alto/baixo · 14 faixa muito pequena
    const recusa = (msg, cod) => Object.assign(new Error(msg), { cod });
    if (this.bloqueado) return { ok: false, cod: 7, erro: 'Dispositivo protegido contra escrita. Informe o código de liberação.' };
    const num = () => { const v = Number(String(valor).replace(',', '.')); if (!Number.isFinite(v)) throw recusa('Valor inválido', 2); return v; };
    const entre = (v, a, b, msg) => { if (v < a) throw recusa(msg, 4); if (v > b) throw recusa(msg, 3); return v; };
    try {
      switch (nome) {
        case 'tipo': {
          if (!TIPOS[valor]) throw new Error('Tipo de sensor inválido');
          const eraTemp = this.ehTemperatura();
          p.tipo = valor;
          const L = this.limites();
          // mudou de temperatura para resistência (ou o contrário): a faixa antiga não vale mais
          if (eraTemp !== this.ehTemperatura()) { p.inicio = this.ehTemperatura() ? deC(0, p.unidade) : L.min; p.fim = this.ehTemperatura() ? deC(100, p.unidade) : L.max; }
          p.inicio = clamp(p.inicio, L.min, L.max - L.span);
          p.fim = clamp(p.fim, p.inicio + L.span, L.max);
          this.pvFiltro = null; this.pvMin = null; this.pvMax = null;
          break;
        }
        case 'conexao': { const v = num(); if (![2, 3, 4].includes(v)) throw new Error('Use 2, 3 ou 4 fios'); p.conexao = v; break; }
        case 'unidade': {
          if (!['C', 'F'].includes(valor)) throw new Error('Unidade inválida');
          if (valor !== p.unidade && this.ehTemperatura()) {      // converte o que estava gravado
            const paraNova = (v) => deC(emC(v, p.unidade), valor);
            p.inicio = +paraNova(p.inicio).toFixed(2); p.fim = +paraNova(p.fim).toFixed(2);
            p.offset = +(valor === 'F' ? p.offset * 1.8 : p.offset / 1.8).toFixed(2);
            if (this.pvMin != null) { this.pvMin = paraNova(this.pvMin); this.pvMax = paraNova(this.pvMax); }
          }
          p.unidade = valor;
          break;
        }
        case 'inicio': case 'fim': {
          const v = num(), L = this.limites();
          if (v < L.min) throw recusa(`Valor muito baixo (mín. ${L.min})`, nome === 'inicio' ? 10 : 12);
          if (v > L.max) throw recusa(`Valor muito alto (máx. ${L.max})`, nome === 'inicio' ? 9 : 11);
          const ini = nome === 'inicio' ? v : p.inicio, fim = nome === 'fim' ? v : p.fim;
          if (fim - ini < L.span) throw recusa(`Faixa muito pequena (mín. ${L.span} ${this.unidadeTexto()})`, 14);
          p[nome] = v;
          break;
        }
        case 'comp2f': { p.comp2f = entre(num(), 0, 30, 'Permitido: 0 a 30 Ω'); break; }
        case 'falha': { if (!['alto', 'baixo'].includes(valor)) throw new Error('Opção inválida'); p.falha = valor; break; }
        case 'saida': { if (!['4-20', '20-4'].includes(valor)) throw new Error('Opção inválida'); p.saida = valor; break; }
        case 'filtro': { p.filtro = entre(num(), 0, 100, 'Permitido: 0 a 100 s'); break; }
        case 'offset': {
          const v = num(), lim = p.unidade === 'F' && this.ehTemperatura() ? 18 : 9.9;
          p.offset = entre(v, -lim, lim, `Permitido: -${lim} a +${lim}`); break;
        }
        case 'tag': p.tag = String(valor).toUpperCase().replace(/[^A-Z0-9 .\-_/]/g, '').slice(0, 8); break;
        case 'descritor': p.descritor = String(valor).toUpperCase().replace(/[^A-Z0-9 .\-_/]/g, '').slice(0, 16); break;
        case 'endereco': { const v = num(); if (!Number.isInteger(v)) throw recusa('Permitido: 0 a 15', 2); p.endereco = entre(v, 0, 15, 'Permitido: 0 a 15'); break; }
        default: throw new Error('Parâmetro desconhecido');
      }
      this.cfgAlterada = true;          // liga o bit "configuração alterada" do estado do dispositivo
      return { ok: true };
    } catch (e) { return { ok: false, erro: e.message, cod: e.cod || 2 }; }
  }

  // --------------------------------------------------------------------------
  //  Comandos de serviço
  // --------------------------------------------------------------------------
  comando(nome, arg) {
    switch (nome) {
      case 'codigo': {                 // código de liberação: 281 libera; qualquer outro bloqueia
        this.bloqueado = Number(arg) !== 281;
        return { ok: true, msg: this.bloqueado ? 'Configuração BLOQUEADA' : 'Configuração liberada' };
      }
      case 'reset': {                  // retorno aos valores de fábrica: código 182
        if (this.bloqueado) return { ok: false, cod: 7, erro: 'Dispositivo protegido contra escrita' };
        if (Number(arg) !== 182) return { ok: false, cod: 16, erro: 'Código incorreto' };
        this.p = { ...FABRICA }; this.sim.ativa = false; this.energizar();
        return { ok: true, msg: 'Valores de fábrica restaurados. Reiniciando…' };
      }
      case 'simular': {                // simulação da saída (teste de malha): 3,58...21,7 mA
        if (this.bloqueado) return { ok: false, cod: 7, erro: 'Dispositivo protegido contra escrita' };
        if (arg === null || arg === false || arg === 'fim') { this.sim.ativa = false; return { ok: true, msg: 'Simulação encerrada' }; }
        if (this.p.endereco > 0) return { ok: false, cod: 11, erro: 'Em multidrop a corrente fica presa em 4 mA' };
        const v = Number(String(arg).replace(',', '.'));
        if (!Number.isFinite(v) || v < 3.58 || v > 21.7) return { ok: false, cod: v > 21.7 ? 3 : 4, erro: 'Permitido: 3,58 a 21,7 mA' };
        this.sim = { ativa: true, mA: v };
        return { ok: true, msg: `Saída fixa em ${v.toFixed(2)} mA` };
      }
      case 'zerarMinMax': this.pvMin = this.pvMax = this.s.pv ?? null; return { ok: true, msg: 'Mín./máx. zerados' };
      default: return { ok: false, erro: 'Comando desconhecido' };
    }
  }

  // --------------------------------------------------------------------------
  //  Um passo de simulação.
  //    ent.rSensor   resistência real do elemento (Ω; Infinity = aberto)
  //    ent.fios      quantos fios o inserto tem de fato (3 ou 4)
  //    ent.rFio      resistência de cada fio (Ω)
  //    ent.rContato  resistência extra em UM dos fios (falha de borne)
  //    ent.tCabecote temperatura do transmissor (°C)
  //    ent.laco      { ub: V, r: Ω, aberto: bool }
  // --------------------------------------------------------------------------
  passo(dt, ent) {
    const p = this.p, d = TIPOS[p.tipo], laco = ent.laco;
    const st = [];                                   // mensagens de status

    // ---- Alimentação pelo laço --------------------------------------------
    // O transmissor precisa de 11,5 V nos bornes. O que sobra da fonte depois
    // da queda na carga define a maior corrente possível.
    const iMaxCarga = laco.r > 0 ? ((laco.ub - 11.5) / laco.r) * 1000 : 23;      // mA
    const ligado = !laco.aberto && laco.ub - 0.0035 * laco.r >= 11.5;             // consegue ao menos 3,5 mA?
    if (!ligado) {
      this.tLigado = 0; this.pvFiltro = null; this.partidaFria = true;
      this.s = { ligado: false, partida: false, mA: 0, pv: null, pvC: null, pct: null, rMedida: null, falha: false, falhaSinal: true, hart: false, uBornes: laco.aberto ? 0 : laco.ub, iMax: Math.max(0, iMaxCarga), status: [laco.aberto ? 'Laço aberto: transmissor desligado' : 'Tensão insuficiente nos bornes (< 11,5 V)'], pvMin: this.pvMin, pvMax: this.pvMax, unidade: this.unidadeTexto() };
      return this.s;
    }
    this.tLigado += dt;
    const partida = this.tLigado < 4;                // atraso de partida: 4 s em 3,8 mA

    // ---- Medição da resistência conforme a conexão configurada ------------
    //  4 fios: mede só o elemento (os fios não entram na conta)
    //  3 fios: compensa os fios supondo que são iguais -> um borne ruim vira erro
    //  2 fios: mede elemento + 2 fios, menos a compensação digitada (comp2f)
    let r = ent.rSensor, aberto = !isFinite(r);
    if (p.conexao === 4) {
      if (ent.fios < 4) aberto = true;               // borne 4 sem fio: circuito aberto
    } else if (p.conexao === 3) {
      r += ent.rContato;
    } else {
      r += 2 * ent.rFio + ent.rContato - p.comp2f;
    }
    // deriva da entrada com a temperatura do cabeçote (referência 25 °C)
    const dTamb = ent.tCabecote - 25;
    if (!aberto) r += this.kEnt * 0.000015 * r * dTamb;
    // resposta da entrada: 1,5 s para RTD (1ª ordem com tau ≈ 0,65 s => t90 ≈ 1,5 s)
    if (!aberto) {
      if (this.rMedFiltro == null || dt <= 0) this.rMedFiltro = r;
      else this.rMedFiltro += (r - this.rMedFiltro) * (1 - Math.exp(-dt / 0.65));
      r = this.rMedFiltro;
    } else this.rMedFiltro = null;

    const ruptura = aberto || r > d.rMax;
    const curto = !aberto && r < 10;
    const falha = ruptura || curto;
    if (ruptura) st.push('Ruptura do sensor (circuito aberto)');
    if (curto) st.push('Curto-circuito no sensor');
    if (p.conexao === 4 && ent.fios < 4 && isFinite(ent.rSensor)) st.push('Conexão configurada a 4 fios, mas o inserto tem 3 fios');

    // ---- Valor de processo (PV) -------------------------------------------
    let pv = null, pvC = null, foraSensor = false;
    if (!falha) {
      let v = converter(p.tipo, r);                  // °C ou Ω
      const exat = Math.max(d.exat[0], (d.exat[1] / 100) * Math.abs(emC(p.fim, this.ehTemperatura() ? p.unidade : 'C') - emC(p.inicio, this.ehTemperatura() ? p.unidade : 'C')));
      v += this.kExat * exat;
      if (v < d.lim[0] || v > d.lim[1]) { foraSensor = true; v = clamp(v, d.lim[0], d.lim[1]); st.push('PV fora dos limites do sensor'); }
      pv = this.ehTemperatura() ? deC(v, p.unidade) : v;
      pv += p.offset;                                // offset do usuário
      // filtro digital de 1ª ordem
      if (this.pvFiltro == null || p.filtro <= 0 || dt <= 0) this.pvFiltro = pv;
      else this.pvFiltro += (pv - this.pvFiltro) * (1 - Math.exp(-dt / p.filtro));
      pv = this.pvFiltro;
      pvC = this.ehTemperatura() ? emC(pv, p.unidade) : null;
      if (!partida) { this.pvMin = this.pvMin == null ? pv : Math.min(this.pvMin, pv); this.pvMax = this.pvMax == null ? pv : Math.max(this.pvMax, pv); }
    } else this.pvFiltro = null;

    // ---- Saída de corrente --------------------------------------------------
    let mA, pct = null, saturada = false;
    if (falha) {
      mA = p.falha === 'baixo' ? 3.6 : 21.6;         // >= 21,0 mA; o TI garante > 21,5 mA
    } else {
      const fr = (pv - p.inicio) / (p.fim - p.inicio);
      pct = fr * 100;
      mA = p.saida === '20-4' ? 20 - 16 * fr : 4 + 16 * fr;
      // derivas da saída: temperatura ambiente e tensão de alimentação
      mA += 16 * (this.kSai * 0.00005 * dTamb + 0.0001 * (laco.ub - 24) * this.kSai);
      if (mA < 3.8 || mA > 20.5) { saturada = true; st.push('Saída saturada: PV fora da faixa configurada'); }
      mA = clamp(mA, 3.8, 20.5);
    }
    let fixa = false;
    if (this.sim.ativa) { mA = this.sim.mA; fixa = true; st.push('Simulação ativa: saída de corrente fixa'); }
    if (p.endereco > 0) { mA = 4; fixa = true; st.push(`Multidrop (endereço ${p.endereco}): saída fixa em 4 mA`); }
    if (partida) { mA = 3.8; st.push('Inicializando (atraso de partida de 4 s)'); }
    // limites físicos: limitador interno de 23 mA e a carga do laço
    const iMax = Math.min(23, iMaxCarga);
    if (mA > iMax) { mA = iMax; st.push(`Carga excessiva: a fonte só sustenta ${iMax.toFixed(1)} mA`); }
    mA = Math.round(mA * 1000) / 1000;

    this.s = {
      ligado: true, partida, mA, pv, pvC, pct, rMedida: aberto ? null : r,
      falha, ruptura, curto, foraSensor, fixa, saturada: saturada && !fixa,
      falhaSinal: mA < 3.8 || mA > 20.5,
      hart: !partida && laco.r >= 250,               // comunicação HART exige >= 250 Ω no laço
      uBornes: laco.ub - (mA / 1000) * laco.r, iMax,
      status: st, pvMin: this.pvMin, pvMax: this.pvMax, unidade: this.unidadeTexto(),
    };
    return this.s;
  }

  info() {
    return { fabricante: 'Endress+Hauser', modelo: 'iTEMP HART TMT182', serie: this.serie, hartRev: 5, bloqueado: this.bloqueado, sim: { ...this.sim }, limites: this.limites() };
  }
}

const reiniciarSorteio = () => { semente_ = 182182; };
module.exports = { reiniciarSorteio, TMT182, TIPOS, FABRICA, PEDIDO, converter, emC, deC };
