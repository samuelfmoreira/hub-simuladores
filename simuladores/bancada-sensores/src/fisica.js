'use strict';
/**
 * Física de detecção dos sensores (didática, baseada na "reserva de sinal" / excess gain).
 *
 * Ideia central, igual à das curvas de catálogo: na distância nominal, com o alvo padrão e a sensibilidade no
 * máximo, o sinal vale exatamente 1 (o limiar). Mais perto, o sinal cresce com o quadrado da distância.
 *   sinal >= 1    -> o receptor "vê luz"
 *   sinal >= 1,2  -> luz estável        sinal <= 0,8 -> escuro estável   (regra dos indicadores de estabilidade)
 *
 * O que é dado de catálogo: distância nominal, distância mínima, alvo, polarização, Sn, fatores de redução do aço,
 * inox e alumínio. O que é aproximação didática: a lei do quadrado, a curva do trimpot, o ângulo de alinhamento,
 * o fundo fixo atrás da esteira e os fatores dos materiais para o capacitivo.
 */

const FUNDO_MM = 260;        // anteparo de alumínio do outro lado da esteira: fica 260 mm atrás da face da peça
const FUNDO_RHO = 0.5;       // refletância difusa desse anteparo
const CAP_FUNDO_MM = 20;     // estrutura metálica da esteira: 20 mm atrás da peça, vista pelo capacitivo
const K_FIBRA = 120;         // contagens do display do amplificador por unidade de sinal, com potência 1

const alinhar = (graus, larg) => Math.exp(-((graus / larg) ** 2));
/** Curva do trimpot: posição 0..1 -> ganho de 1 % a 100 % (logarítmica, como um ajuste real). */
const ganhoTrimpot = (pos) => Math.pow(10, -2 * (1 - Math.max(0, Math.min(1, pos))));
/** Fator de cor da supressão de fundo: preto (6 %) perde só ~10 % de alcance em relação ao branco (90 %). */
const fatorCorBgs = (rho) => 0.9 + 0.1 * Math.min(1, rho / 0.9);
/** Alcance ajustado do capacitivo a partir do potenciômetro (0..1). */
const alcanceCap = (s, pot) => s.smin + (s.sn - s.smin) * Math.max(0, Math.min(1, pot));

/**
 * Avalia um sensor.
 * @param s     modelo do catálogo
 * @param inst  { dist, alinh, trim, dset, cap, fib:{thr,pot} }   (dist em mm; para barreira/retro é o vão até o outro lado)
 * @param peca  peça na frente do sensor (do catálogo de peças) ou null
 * @param antes resultado anterior (para a histerese)
 * @param emissorOk  só para barreira: o emissor está alimentado?
 * @returns { sinal, ativo, estavel, fundo, nivel, motivo }
 *          ativo = "vê luz" (ópticos) ou "detecta" (indutivo/capacitivo); fundo = está enxergando o fundo, não a peça
 */
function avaliar(s, inst, peca, antes, emissorOk = true) {
  const d = Math.max(0.1, inst.dist);
  const era = !!(antes && antes.ativo);
  const r = { sinal: 0, ativo: false, estavel: true, fundo: false, nivel: 0, motivo: '' };
  const histerese = (sinal, lim = 1, queda = 0.85) => (era ? sinal >= lim * queda : sinal >= lim);

  switch (s.tipo) {
    case 'difuso': case 'fibra-difusa': {
      const a = alinhar(inst.alinh || 0, s.tipo === 'difuso' ? 15 : 12);
      const refl = (p) => p.rho + p.brilho * 0.6 * alinhar(inst.alinh || 0, 3);       // brilho só volta se a face estiver de frente
      const eObj = peca && d >= s.dmin ? (refl(peca) / 0.9) * (s.dn / d) ** 2 * a : 0;
      const eFundo = (FUNDO_RHO / 0.9) * (s.dn / (d + FUNDO_MM)) ** 2 * a;
      const e = Math.max(eObj, eFundo);
      r.fundo = eFundo >= eObj;
      if (s.tipo === 'fibra-difusa') return fibra(r, e, inst, era);
      r.sinal = e * ganhoTrimpot(inst.trim);
      r.ativo = histerese(r.sinal);
      if (peca && d < s.dmin) r.motivo = `peça mais perto que a distância mínima (${s.dmin} mm)`;
      break;
    }
    case 'bgs': {
      const corte = Math.max(s.dmin, inst.dset);
      const refl = peca ? peca.rho + peca.brilho * 0.3 : 0;
      const alcPeca = corte * fatorCorBgs(refl);
      const vePeca = !!peca && d >= s.dmin && refl >= 0.04 && d <= alcPeca * (era ? 1.03 : 1);
      const alcFundo = corte * fatorCorBgs(FUNDO_RHO);
      const veFundo = d + FUNDO_MM <= alcFundo;
      r.ativo = vePeca || veFundo;
      r.fundo = !vePeca && veFundo;
      r.sinal = Math.max(peca && refl >= 0.04 ? alcPeca / d : 0, alcFundo / (d + FUNDO_MM));
      r.estavel = r.sinal >= 1.1 || r.sinal <= 0.9;
      return r;
    }
    case 'retro': case 'barreira': case 'fibra-barreira': {
      const larg = s.tipo === 'retro' ? 3 : s.tipo === 'barreira' ? 4 : 6;
      let base = (s.dn / d) ** 2 * alinhar(inst.alinh || 0, larg);
      if (d < s.dmin) { base = 0; r.motivo = `refletor mais perto que a distância mínima (${s.dmin} mm)`; }
      if (!emissorOk) { base = 0; r.motivo = 'emissor sem alimentação'; }
      let e = base;
      if (peca) {
        e = base * (s.tipo === 'retro' ? peca.tau ** 2 : peca.tau);                 // retro: a luz atravessa a peça duas vezes
        if (s.tipo === 'retro' && !s.polarizado) e += peca.brilho * (s.dn / (2 * d)) ** 2;   // sem polarização, o brilho devolve luz
      }
      if (s.tipo === 'fibra-barreira') return fibra(r, e, inst, era);
      r.sinal = e * (s.ajuste === 'trimpot' ? ganhoTrimpot(inst.trim) : 1);
      r.ativo = histerese(r.sinal);
      break;
    }
    case 'indutivo': {
      const alc = peca ? s.sn * peca.metal : 0;
      r.sinal = alc / d;
      r.ativo = era ? d <= alc * 1.1 : d <= alc;                                       // histerese de 10 %
      r.estavel = r.sinal >= 1 / 0.81 || r.sinal <= 0.8;                               // distância segura Sa = 0,81 Sn
      if (peca && !peca.metal) r.motivo = 'peça não metálica: o indutivo não enxerga';
      return r;
    }
    case 'capacitivo': {
      const saj = alcanceCap(s, inst.cap);
      const alc = peca ? saj * peca.cap : 0;
      const sFundo = saj / (d + CAP_FUNDO_MM);
      const sPeca = alc / d;
      r.sinal = Math.max(sPeca, sFundo);
      r.ativo = era ? r.sinal >= 0.9 : r.sinal >= 1;
      r.fundo = sFundo >= 1 && sFundo >= sPeca;
      r.estavel = r.sinal >= 1.25 || r.sinal <= 0.8;
      if (r.fundo) r.motivo = 'sensibilidade alta demais: está detectando a estrutura da esteira';
      return r;
    }
    default: return r;
  }
  r.sinal = Math.min(r.sinal, 9999);
  r.estavel = r.sinal >= 1.2 || r.sinal <= 0.8;
  if (r.ativo && r.fundo && !r.motivo) r.motivo = 'está enxergando o fundo (anteparo do outro lado)';
  return r;
}

/** Amplificador de fibra: o display mostra o nível de luz (0 a 9999) e compara com o limiar. */
function fibra(r, e, inst, era) {
  const f = inst.fib || { thr: 1500, pot: 1 };
  r.nivel = Math.max(0, Math.min(9999, Math.round(K_FIBRA * e * f.pot)));
  r.sinal = f.thr > 0 ? r.nivel / f.thr : 0;
  r.ativo = era ? r.nivel >= f.thr * 0.95 : r.nivel >= f.thr;
  r.estavel = r.sinal >= 1.2 || r.sinal <= 0.8;
  if (r.ativo && r.fundo) r.motivo = 'está enxergando o fundo (anteparo do outro lado)';
  return r;
}

/** Nível de luz "cru" do amplificador de fibra, sem saturar o display (usado pelo Smart Tuning). */
function nivelFibraCru(s, inst, peca) {
  const copia = Object.assign({}, inst, { fib: { thr: 1, pot: 1 } });
  const d = Math.max(0.1, inst.dist);
  if (s.tipo === 'fibra-barreira') return K_FIBRA * (s.dn / d) ** 2 * alinhar(copia.alinh || 0, 6) * (peca ? peca.tau : 1);
  const a = alinhar(copia.alinh || 0, 12);
  const eObj = peca ? ((peca.rho + peca.brilho * 0.6 * alinhar(copia.alinh || 0, 3)) / 0.9) * (s.dn / d) ** 2 * a : 0;
  return K_FIBRA * Math.max(eObj, (FUNDO_RHO / 0.9) * (s.dn / (d + FUNDO_MM)) ** 2 * a);
}

module.exports = { avaliar, nivelFibraCru, ganhoTrimpot, alcanceCap, fatorCorBgs, FUNDO_MM, FUNDO_RHO, CAP_FUNDO_MM, K_FIBRA };
