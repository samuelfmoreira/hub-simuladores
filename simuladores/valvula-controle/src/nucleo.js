'use strict';
// Núcleo determinístico: passo fixo, sem relógio e sem sorteio dentro da física.
// Interface: comando(c) → {ok, msg} · passo(dt) · retrato()
const { CAT } = require('./catalogo');

const DT = 0.002;                         // s
const PORTAS_AR = ['REDE', 'FR_IN', 'FR_OUT', 'POS_SUP', 'POS_OUT1', 'ATU'];
const PORTAS_EL = ['CAL_P', 'CAL_N', 'POS_P', 'POS_N'];
const NOME_PORTA = {
  REDE: 'rede de ar', FR_IN: 'entrada do filtro regulador', FR_OUT: 'saída do filtro regulador',
  POS_SUP: 'SUP do posicionador', POS_OUT1: 'OUT1 do posicionador', ATU: 'atuador',
  CAL_P: 'calibrador (+)', CAL_N: 'calibrador (−)', POS_P: 'borne + do posicionador', POS_N: 'borne − do posicionador',
};
const GABARITO = [['REDE', 'FR_IN'], ['FR_OUT', 'POS_SUP'], ['POS_OUT1', 'ATU'], ['CAL_P', 'POS_P'], ['CAL_N', 'POS_N']];
const FALHAS = {
  supBaixo: { nome: 'Pressão de suprimento baixa', sintoma: 'A válvula não chega a 100 %.' },
  diafragma: { nome: 'Diafragma do atuador furado', sintoma: 'Não abre toda e o consumo de ar dispara.' },
  gaxeta: { nome: 'Gaxeta apertada demais (atrito alto)', sintoma: 'A haste anda aos trancos e a válvula oscila.' },
  bico: { nome: 'Bico (nozzle) entupido', sintoma: 'A válvula não responde ao sinal.' },
  fioSolto: { nome: 'Fio do sinal 4–20 mA solto', sintoma: 'Corrente zero no posicionador; válvula fechada.' },
  polaridade: { nome: 'Polaridade do sinal invertida', sintoma: 'Há corrente, mas a válvula não responde.' },
  alavanca: { nome: 'Alavanca de realimentação solta', sintoma: 'Vira liga-desliga: qualquer sinal abre tudo.' },
  mangueira: { nome: 'Mangueira OUT1 → atuador solta', sintoma: 'Ar escapando e válvula fechada.' },
  descal: { nome: 'Zero e span fora de ajuste', sintoma: 'A posição não confere com o sinal.' },
  chaveM: { nome: 'Chave A/M esquecida em M (manual)', sintoma: 'Válvula toda aberta, ignora o sinal.' },
  hunting: { nome: 'Ganho alto para atuador pequeno (falta o orifício)', sintoma: 'A válvula fica caçando (oscila sem parar).' },
};
const ORDEM_SURPRESA = ['chaveM', 'supBaixo', 'polaridade', 'alavanca', 'diafragma', 'descal', 'bico', 'mangueira', 'gaxeta', 'fioSolto', 'hunting'];
const PONTOS = [4, 8, 12, 16, 20];
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const par = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

function criarNucleo(salvo) {
  const A = CAT.atuador, P = CAT.posicionador, V = CAT.valvula, PR = CAT.processo;
  const QCAP = P.capacidade / 60;         // NL/s com 1,4 kgf/cm²
  const E = {                              // estado
    t: 0,
    lig: new Set(GABARITO.map(([a, b]) => par(a, b))),
    redeAberta: false, regAjuste: 1.4, pSup: 0,
    chave: 'LOCAL', mA: 4.0, mvClp: 0, mAClp: null, bombaLocal: false, bombaClp: false, clpOnline: false,
    zero: 0, span: 1, trava: true, am: 'A', tampa: false, pino: 20, orificio: false,
    n: 0, pAtu: 0, x: 0, movendo: false, abertura: 0, eFilt: 0, erro: 0,
    trim: 'igual', nBomba: 0, q: 0, qMed: 0, p1: 0, p2: 0,
    falhas: { diafragma: false, gaxeta: false, bico: false, alavanca: false, hunting: false },
    surpresa: null, contSurpresa: 0, contDescal: 0,
    tabela: { sub: [null, null, null, null, null], des: [null, null, null, null, null] },
    sentido: 'sub', tEstavel: 0, xRef: 0, tAlvo: 0,
    feitas: {}, consumo: 0, vazando: [], avisos: [],
  };
  if (salvo) restaurar(salvo);

  // ---------- ligações ----------
  const tem = (a, b) => E.lig.has(par(a, b));
  const ocupada = (p) => { for (const k of E.lig) if (k.split('|').includes(p)) return true; return false; };
  function circuito() {
    const arFR = tem('REDE', 'FR_IN');
    const supPos = arFR && tem('FR_OUT', 'POS_SUP');
    let atu = 'aberto';
    if (tem('POS_OUT1', 'ATU')) atu = 'pos';
    else if (tem('FR_OUT', 'ATU') && arFR) atu = 'direto';
    else if (tem('POS_SUP', 'ATU')) atu = 'trocado';
    const trocado = tem('FR_OUT', 'POS_OUT1') && arFR;
    let el = 'aberto';
    if (tem('CAL_P', 'POS_P') && tem('CAL_N', 'POS_N')) el = 'ok';
    else if (tem('CAL_P', 'POS_N') && tem('CAL_N', 'POS_P')) el = 'invertido';
    return { arFR, supPos, atu, trocado, el };
  }

  // ---------- característica e estática ----------
  const refDe = (sig) => E.zero + 15 + E.span * (sig - 15);           // % de curso pedido pelo motor de torque
  function fTrim(x) {                                                 // fração do Kv conforme o obturador
    if (x <= 0) return 0;
    if (E.trim === 'linear') return x;
    if (E.trim === 'rapida') return Math.sqrt(x);
    const f = Math.pow(V.rangeabilidade, x - 1);                      // igual porcentagem
    return x < 0.03 ? f * (x / 0.03) : f;                             // fecha de verdade perto da sede
  }
  function vazaoDe(x, n) {
    const kv = V.kv * fTrim(x), p0 = PR.bombaP0 * n * n;
    if (kv <= 1e-6 || p0 <= 0) return { q: 0, p1: p0, p2: 0, dp: p0 };
    const q = Math.sqrt(p0 / (1 / (kv * kv) + PR.perdaLinha));
    const p1 = p0 - 0.6 * PR.perdaLinha * q * q, p2 = 0.4 * PR.perdaLinha * q * q;
    return { q, p1, p2, dp: p1 - p2 };
  }
  function estatica(mA) {                                             // posição final ideal (sem atrito), em %
    const sig = (mA - P.sinalMin) / 16 * 100, g = 20 / E.pino;
    let x = lim(refDe(sig) / g, 0, 100);
    const xMax = lim((E.regAjuste - A.molaMin) / (A.molaMax - A.molaMin) * 100, 0, 100);
    return Math.min(x, xMax);
  }

  // ---------- passo ----------
  function passo(dt) {
    dt = dt || DT; E.t += dt;
    const c = circuito(), f = E.falhas;
    // ar de suprimento
    const alvoSup = (E.redeAberta && c.arFR) ? Math.min(PR.redeAr, E.regAjuste) : 0;
    E.pSup += (alvoSup - E.pSup) * Math.min(1, dt / 0.12);
    const pSupPos = c.supPos ? E.pSup : 0;
    // sinal
    if (E.chave === 'REMOTO') E.mA = E.mAClp != null ? E.mAClp : lim(4 + 0.16 * E.mvClp, 3.8, 20.5);   // mAClp: corrente que sai do cartão do S7-1200 virtual
    const iLoop = c.el === 'aberto' ? 0 : E.mA;
    const sig = c.el === 'ok' ? (iLoop - P.sinalMin) / 16 * 100 : -25;  // invertido: o motor de torque empurra para o lado errado
    // posicionador: balanço de forças
    const g = f.alavanca ? 0 : 20 / E.pino;
    const e = refDe(sig) - E.x * 100 * g;
    E.erro = e;
    E.eFilt += (e - E.eFilt) * Math.min(1, dt / 0.010);
    const eb = f.hunting ? 1.5 : 6.0, sens = f.hunting ? 0.05 : P.sensibilidade;
    let alvoAb;
    const mod = Math.abs(E.eFilt);
    if (f.bico) alvoAb = -1;
    else alvoAb = mod <= sens ? 0 : Math.sign(E.eFilt) * Math.min(1, (mod - sens) / eb);
    E.abertura += (alvoAb - E.abertura) * Math.min(1, dt / (f.hunting ? 0.05 : 0.015));
    const cap = QCAP * (E.orificio ? 0.25 : 1);
    let qAr = 0; const vaz = [];
    const vol = A.volumeMorto + A.area * (A.curso / 10) / 1000 * E.x;   // litros
    let p = E.n / vol;
    const para = (alvo) => cap * Math.sign(alvo - p) * Math.sqrt(Math.abs(alvo - p) / 1.4);
    if (c.atu === 'pos') {
      if (E.am === 'M') qAr = para(pSupPos);
      else if (E.abertura > 0) qAr = cap * E.abertura * Math.sqrt(Math.max(pSupPos - p, 0) / 1.4);
      else qAr = cap * E.abertura * Math.sqrt(Math.max(p, 0) / 1.4);
    } else if (c.atu === 'direto') qAr = para(E.pSup);
    else { qAr = -4 * QCAP * Math.sqrt(Math.max(p, 0) / 1.4); }        // atuador aberto para a atmosfera
    let consumo = c.supPos ? P.consumo * (E.pSup / 1.4) : 0;            // sangria do bico (NL/min)
    if (f.diafragma) { const ql = 0.9 * Math.sqrt(Math.max(p, 0)); qAr -= ql; consumo += ql * 60; if (p > 0.05) vaz.push('ar saindo pelo respiro do atuador'); }
    if (qAr > 0) consumo += qAr * 60;
    if (E.pSup > 0.05) {
      if (c.arFR && !ocupada('FR_OUT')) { vaz.push('ar escapando pela saída do filtro regulador'); consumo += 300; }
      if (c.supPos && !ocupada('POS_OUT1') && (E.abertura > 0.02 || E.am === 'M')) { vaz.push('ar escapando pela conexão OUT1'); consumo += 80; }
      if (c.trocado) { vaz.push('ar entrando por OUT1 e saindo pelo escape do relé piloto'); consumo += 80; }
    }
    E.n = Math.max(0, E.n + qAr * dt);
    p = E.n / vol; E.pAtu = p;
    // atuador: mola, diafragma e atrito da gaxeta (quase-estático, com atrito estático maior que o dinâmico)
    const pf = f.gaxeta ? 0.060 : 0.006, pfs = f.gaxeta ? 0.095 : 0.007, fx = A.molaMax - A.molaMin;
    const up = (p - pf - A.molaMin) / fx, dn = (p + pf - A.molaMin) / fx;
    let alvo = E.x;
    if (!E.movendo) {
      if (E.x < (p - pfs - A.molaMin) / fx) { alvo = up; E.movendo = true; }
      else if (E.x > (p + pfs - A.molaMin) / fx) { alvo = dn; E.movendo = true; }
    } else if (E.x < up) alvo = up; else if (E.x > dn) alvo = dn; else E.movendo = false;
    const xAnt = E.x;
    E.x = lim(E.x + lim(alvo - E.x, -4 * dt, 4 * dt), 0, 1);
    if (E.x === xAnt) E.movendo = false;
    if (Math.abs(E.x - E.xRef) > 0.0008) { E.xRef = E.x; E.tEstavel = 0; } else E.tEstavel += dt;
    // processo: bomba, válvula e linha
    const bomba = E.chave === 'REMOTO' ? E.bombaClp : E.bombaLocal;
    E.nBomba += ((bomba ? 1 : 0) - E.nBomba) * Math.min(1, dt / 0.6);
    const h = vazaoDe(E.x, E.nBomba);
    E.q = h.q; E.p1 = h.p1; E.p2 = h.p2;
    E.qMed += (h.q - E.qMed) * Math.min(1, dt / 0.35);
    // missão do processo: vazão no alvo por 10 s
    if (bomba && E.chave === 'REMOTO' && Math.abs(E.qMed - 3.0) <= 0.15) E.tAlvo += dt; else E.tAlvo = 0;
    E.consumo = consumo; E.vazando = vaz;
    conferirMissoes(c);
  }

  // ---------- missões ----------
  function tabelaResultado() {
    const T = E.tabela; let n = 0, eMax = 0, hMax = 0;
    for (let i = 0; i < 5; i++) {
      const ideal = (PONTOS[i] - 4) / 16 * 100;
      for (const s of ['sub', 'des']) if (T[s][i] != null) { n++; eMax = Math.max(eMax, Math.abs(T[s][i] - ideal)); }
      if (T.sub[i] != null && T.des[i] != null) hMax = Math.max(hMax, Math.abs(T.sub[i] - T.des[i]));
    }
    const completa = n === 10;
    return { n, completa, erroMax: eMax, histMax: hMax, aprovada: completa && eMax <= P.linearidade && hMax <= P.histerese };
  }
  function conferirMissoes(c) {
    const M = E.feitas;
    const pronto = E.redeAberta && Math.abs(E.pSup - 1.4) <= 0.1 && c.el === 'ok' && c.supPos && c.atu === 'pos' && E.am === 'A';
    if (pronto) M.preparar = true;
    const r0 = refDe(0), r100 = refDe(100), semFalha = !Object.values(E.falhas).some(Boolean) && E.pino === 20;
    if (pronto && semFalha && r0 >= -1.0 && r0 <= 0.3) M.zero = true;
    if (pronto && semFalha && r0 >= -1.0 && r0 <= 0.3 && Math.abs(r100 - 100) <= 0.5 && E.trava) M.span = true;
    if (tabelaResultado().aprovada) M.tabela = true;
    if (E.surpresa && E.surpresa.acertou && !falhaAtiva(E.surpresa.id)) { E.surpresa.resolvida = true; M.diagnostico = true; }
    if (E.tAlvo >= 10) M.processo = true;
  }
  function falhaAtiva(id) {
    const c = circuito();
    switch (id) {
      case 'supBaixo': return E.regAjuste < 1.3;
      case 'fioSolto': return c.el === 'aberto';
      case 'polaridade': return c.el === 'invertido';
      case 'mangueira': return c.atu !== 'pos';
      case 'descal': { const a = refDe(0), b = refDe(100); return !(a >= -1 && a <= 0.3 && Math.abs(b - 100) <= 0.5); }
      case 'chaveM': return E.am === 'M';
      case 'hunting': return E.falhas.hunting && !E.orificio;
      default: return !!E.falhas[id];
    }
  }
  function aplicarFalha(id) {
    switch (id) {
      case 'supBaixo': E.regAjuste = 0.7; break;
      case 'fioSolto': E.lig.delete(par('CAL_P', 'POS_P')); break;
      case 'polaridade': E.lig.delete(par('CAL_P', 'POS_P')); E.lig.delete(par('CAL_N', 'POS_N')); E.lig.add(par('CAL_P', 'POS_N')); E.lig.add(par('CAL_N', 'POS_P')); break;
      case 'mangueira': E.lig.delete(par('POS_OUT1', 'ATU')); break;
      case 'descal': E.zero = 6.5; E.span = 0.86; break;
      case 'chaveM': E.am = 'M'; break;
      case 'hunting': E.falhas.hunting = true; E.orificio = false; break;
      default: E.falhas[id] = true;
    }
  }
  function removerFalha(id) {
    switch (id) {
      case 'supBaixo': E.regAjuste = 1.4; break;
      case 'fioSolto': case 'polaridade':
        for (const a of ['CAL_P', 'CAL_N']) for (const b of ['POS_P', 'POS_N']) E.lig.delete(par(a, b));
        E.lig.add(par('CAL_P', 'POS_P')); E.lig.add(par('CAL_N', 'POS_N')); break;
      case 'mangueira': E.lig.add(par('POS_OUT1', 'ATU')); break;
      case 'descal': E.zero = 0; E.span = 1; break;
      case 'chaveM': E.am = 'A'; break;
      case 'hunting': E.falhas.hunting = false; break;
      default: E.falhas[id] = false;
    }
  }

  // ---------- comandos ----------
  const ok = (msg) => ({ ok: true, msg: msg || '' }), nao = (msg) => ({ ok: false, msg });
  function comando(c) {
    if (!c || typeof c !== 'object') return nao('comando inválido');
    switch (c.t) {
      case 'rede': E.redeAberta = !!c.v; return ok(E.redeAberta ? 'Rede de ar aberta.' : 'Rede de ar fechada.');
      case 'reg': E.regAjuste = lim(Number(c.v) || 0, 0, CAT.filtroRegulador.faixaMax); return ok();
      case 'regDelta': E.regAjuste = lim(Math.round((E.regAjuste + Number(c.d)) * 100) / 100, 0, CAT.filtroRegulador.faixaMax); return ok();
      case 'chave': E.chave = c.v === 'REMOTO' ? 'REMOTO' : 'LOCAL'; return ok('Chave em ' + E.chave + '.');
      case 'mA': {
        if (E.chave !== 'LOCAL') return nao('Com a chave em REMOTO quem manda o sinal é o CLP.');
        const v = lim(Math.round(Number(c.v) * 100) / 100, 0, 24);
        if (v > E.mA) E.sentido = 'sub'; else if (v < E.mA) E.sentido = 'des';
        if (v !== E.mA) E.tEstavel = 0;                                // mexeu no sinal: espera a haste parar de novo
        E.mA = v; return ok();
      }
      case 'bomba': if (E.chave !== 'LOCAL') return nao('Em REMOTO a bomba é comandada pelo CLP.'); E.bombaLocal = !!c.v; return ok(E.bombaLocal ? 'Bomba ligada.' : 'Bomba desligada.');
      case 'clp': E.clpOnline = !!c.online; if (c.mv != null) E.mvClp = lim(Number(c.mv) || 0, 0, 100); if (c.bomba != null) E.bombaClp = !!c.bomba; E.mAClp = c.mA != null ? lim(Number(c.mA) || 0, 0, 24) : null; return ok();
      case 'tampa': E.tampa = !!c.v; return ok();
      case 'zero': {
        if (!E.tampa) return nao('Abra a tampa do posicionador para chegar aos ajustes.');
        E.zero = lim(c.v != null ? Number(c.v) : E.zero + Number(c.d), -25, 25); return ok();
      }
      case 'trava': if (!E.tampa) return nao('Abra a tampa do posicionador.'); E.trava = !!c.v; return ok(E.trava ? 'Parafuso de trava do span apertado.' : 'Trava do span solta.');
      case 'span': {
        if (!E.tampa) return nao('Abra a tampa do posicionador para chegar aos ajustes.');
        if (E.trava) return nao('Solte o parafuso de trava antes de girar o span.');
        E.span = lim(c.v != null ? Number(c.v) : E.span + Number(c.d), 0.5, 1.5); return ok();
      }
      case 'am': if (!E.tampa) return nao('A chave A/M fica dentro do posicionador: abra a tampa.'); E.am = c.v === 'M' ? 'M' : 'A'; return ok('Chave A/M em ' + E.am + '.');
      case 'orificio': E.orificio = !!c.v; return ok(E.orificio ? 'Orifício instalado na saída OUT1.' : 'Orifício retirado.');
      case 'pino': if (!CAT.posicionador.marcasPino.includes(Number(c.v))) return nao('marca inválida'); E.pino = Number(c.v); return ok('Pino da alavanca na marca ' + E.pino + ' mm.');
      case 'trim': if (!['igual', 'linear', 'rapida'].includes(c.v)) return nao('obturador inválido'); E.trim = c.v; return ok();
      case 'ligar': {
        const a = c.a, b = c.b;
        if (a === b) return nao('Escolha dois pontos diferentes.');
        const ar = PORTAS_AR.includes(a) && PORTAS_AR.includes(b), el = PORTAS_EL.includes(a) && PORTAS_EL.includes(b);
        if (!ar && !el) return nao('Não dá para ligar mangueira em borne nem fio em conexão de ar.');
        if (ocupada(a)) return nao('Já existe ligação em ' + NOME_PORTA[a] + '. Solte-a primeiro.');
        if (ocupada(b)) return nao('Já existe ligação em ' + NOME_PORTA[b] + '. Solte-a primeiro.');
        if (el && a.slice(0, 3) === b.slice(0, 3)) return nao('Isso fecha curto no próprio aparelho. Ligue o calibrador ao posicionador.');
        if (ar && (a === 'REDE' || b === 'REDE') && !(a === 'FR_IN' || b === 'FR_IN'))
          return nao('A rede (7 kgf/cm², ar sem tratar) entra sempre pelo filtro regulador.');
        if (ar && (a === 'FR_IN' || b === 'FR_IN') && !(a === 'REDE' || b === 'REDE')) return nao('A entrada do filtro regulador recebe o ar da rede.');
        E.lig.add(par(a, b)); return ok('Ligado: ' + NOME_PORTA[a] + ' ↔ ' + NOME_PORTA[b] + '.');
      }
      case 'desligar': return E.lig.delete(par(c.a, c.b)) ? ok('Ligação removida.') : nao('Essa ligação não existe.');
      case 'desmontar': E.lig.clear(); E.redeAberta = false; return ok('Tudo desligado. Monte do zero.');
      case 'gabarito': E.lig = new Set(GABARITO.map(([a, b]) => par(a, b))); return ok('Ligações do gabarito montadas.');
      case 'falha': {
        if (!FALHAS[c.id]) return nao('falha desconhecida');
        if (c.v) aplicarFalha(c.id); else removerFalha(c.id);
        return ok((c.v ? 'Falha aplicada: ' : 'Falha removida: ') + FALHAS[c.id].nome);
      }
      case 'reparar': if (!(c.id in E.falhas)) return nao('nada a reparar'); E.falhas[c.id] = false; return ok('Reparo feito.');
      case 'surpresa': {
        for (const id of Object.keys(FALHAS)) removerFalha(id);
        const id = ORDEM_SURPRESA[E.contSurpresa % ORDEM_SURPRESA.length]; E.contSurpresa++;
        aplicarFalha(id); E.surpresa = { id, tentativas: 0, acertou: false, resolvida: false };
        return ok('Falha surpresa aplicada. Observe, meça e diga qual é.');
      }
      case 'diagnostico': {
        if (!E.surpresa) return nao('Peça primeiro uma falha surpresa.');
        E.surpresa.tentativas++;
        if (c.id === E.surpresa.id) { E.surpresa.acertou = true; return ok('Correto: ' + FALHAS[c.id].nome + '. Agora corrija.'); }
        return nao('Não é essa. Volte aos sintomas: pressões, corrente e posição.');
      }
      case 'registrar': {
        const i = PONTOS.findIndex((m) => Math.abs(m - E.mA) <= 0.05);
        if (i < 0) return nao('Ponha o sinal em 4, 8, 12, 16 ou 20 mA para registrar.');
        if (E.tEstavel < 1.5) return nao('Espere a haste parar antes de anotar.');
        const pos = Math.round(E.x * 10000) / 100, T = E.tabela; let s = E.sentido;
        if (i === 4) { T.sub[4] = pos; T.des[4] = pos; s = 'sub'; }
        else if (i === 0) { if (s === 'des') { T.des[0] = pos; if (T.sub[0] == null) T.sub[0] = pos; } else T.sub[0] = pos; }
        else T[s][i] = pos;
        return ok('Anotado: ' + PONTOS[i] + ' mA (' + (s === 'sub' ? 'subida' : 'descida') + ') = ' + pos.toFixed(2) + ' %.');
      }
      case 'limparTabela': E.tabela = { sub: [null, null, null, null, null], des: [null, null, null, null, null] }; return ok('Tabela limpa.');
      case 'descalibrar': {
        const conj = [[6.5, 0.86], [-4.0, 1.12], [3.0, 1.08], [-7.0, 0.9]][E.contDescal % 4]; E.contDescal++;
        E.zero = conj[0]; E.span = conj[1]; E.trava = true; E.tabela = { sub: [null, null, null, null, null], des: [null, null, null, null, null] };
        return ok('Posicionador descalibrado para treino. Ajuste zero e span.');
      }
      case 'zerarMissoes': E.feitas = {}; return ok('Missões zeradas.');
      default: return nao('comando desconhecido: ' + c.t);
    }
  }

  // ---------- retrato ----------
  function retrato() {
    const c = circuito(), iLoop = c.el === 'aberto' ? 0 : E.mA, r = tabelaResultado();
    const bomba = E.chave === 'REMOTO' ? E.bombaClp : E.bombaLocal;
    const avisos = [];
    if (!c.arFR) avisos.push('Filtro regulador sem ar da rede.');
    else if (!c.supPos) avisos.push('Posicionador sem ar em SUP.');
    if (c.atu === 'aberto') avisos.push('Atuador sem mangueira.');
    if (c.atu === 'direto') avisos.push('Ar do regulador direto no atuador: carga manual, o posicionador está fora.');
    if (c.trocado || c.atu === 'trocado') avisos.push('SUP e OUT1 trocados.');
    if (c.el === 'aberto') avisos.push('Laço 4–20 mA aberto (0 mA).');
    if (c.el === 'invertido') avisos.push('Polaridade invertida nos bornes.');
    if (c.supPos && E.redeAberta && E.pSup < P.supMin - 0.05 && E.pSup > 0.05) avisos.push('Suprimento abaixo de 1,4 kgf/cm² (mínimo do manual).');
    if (E.am === 'M') avisos.push('Chave A/M em M: suprimento direto no atuador.');
    const s = E.surpresa, oculto = s && !s.acertou;
    return {
      t: Math.round(E.t * 1000) / 1000,
      lig: [...E.lig], circuito: c, avisos, vazando: E.vazando,
      redeAberta: E.redeAberta, regAjuste: E.regAjuste, pSup: E.pSup, pRede: E.redeAberta ? PR.redeAr : 0,
      chave: E.chave, mA: E.mA, iLoop, vBornes: iLoop * P.impedancia / 1000, mvClp: E.mvClp, clpOnline: E.clpOnline,
      sinalPct: (iLoop - 4) / 16 * 100,
      zero: E.zero, span: E.span, trava: E.trava, am: E.am, tampa: E.tampa, pino: E.pino, orificio: E.orificio,
      pAtu: E.pAtu, x: E.x, pos: E.x * 100, cursoMm: E.x * A.curso, erro: E.erro, abertura: E.abertura, estavel: E.tEstavel >= 1.5,
      forcaAr: E.pAtu * A.area, forcaMola: (A.molaMin + (A.molaMax - A.molaMin) * E.x) * A.area,
      trim: E.trim, bomba, nBomba: E.nBomba, q: E.qMed, p1: E.p1, p2: E.p2, dp: Math.max(0, E.p1 - E.p2), kvAtual: V.kv * fTrim(E.x),
      fechada: E.x <= 0.005, aberta: E.x >= 0.995, consumo: E.consumo,
      falhas: oculto ? null : Object.fromEntries(Object.keys(FALHAS).map((id) => [id, falhaAtiva(id)])),
      surpresa: s ? { ativa: true, tentativas: s.tentativas, acertou: s.acertou, resolvida: s.resolvida, id: s.acertou ? s.id : null } : null,
      tabela: E.tabela, resultado: r, sentido: E.sentido, feitas: { ...E.feitas }, tAlvo: E.tAlvo,
    };
  }
  /** O que o painel do S7-1200 virtual vê do processo (chamado a cada passo: só o necessário). */
  function vistaClp() { return { q: E.qMed, pos: E.x * 100, p1: E.p1, bomba: E.nBomba > 0.5, remoto: E.chave === 'REMOTO', fechada: E.x <= 0.005, aberta: E.x >= 0.995 }; }
  function guardar() {
    return { lig: [...E.lig], regAjuste: E.regAjuste, zero: E.zero, span: E.span, trava: E.trava, pino: E.pino, orificio: E.orificio, trim: E.trim, tabela: E.tabela, feitas: E.feitas, contSurpresa: E.contSurpresa, contDescal: E.contDescal };
  }
  function restaurar(s) {
    try {
      if (Array.isArray(s.lig)) E.lig = new Set(s.lig);
      for (const k of ['regAjuste', 'zero', 'span', 'pino', 'contSurpresa', 'contDescal']) if (typeof s[k] === 'number') E[k] = s[k];
      for (const k of ['trava', 'orificio']) if (typeof s[k] === 'boolean') E[k] = s[k];
      if (['igual', 'linear', 'rapida'].includes(s.trim)) E.trim = s.trim;
      if (s.tabela && s.tabela.sub && s.tabela.des) E.tabela = s.tabela;
      if (s.feitas) E.feitas = s.feitas;
    } catch (e) { /* dado guardado inválido: segue com o original */ }
  }
  return { comando, passo, retrato, vistaClp, guardar, estatica, vazaoDe, refDe, DT };
}

module.exports = { criarNucleo, DT, FALHAS, PONTOS, GABARITO, NOME_PORTA, PORTAS_AR, PORTAS_EL };
