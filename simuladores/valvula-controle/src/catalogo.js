'use strict';
// Dados do conjunto. "fonte" diz de onde veio cada número:
//   manual   = manual do posicionador YT-1000L (Rotork YTC)
//   foto     = lido nas fotos do equipamento da bancada
//   norma    = dimensão de norma (ASME/ISA)
//   exemplo  = valor típico adotado, não é dado do fabricante deste conjunto
const CAT = {
  posicionador: {
    modelo: 'YT-1000L (linear, simples ação)',
    sinalMin: 4, sinalMax: 20,            // mA — manual
    impedancia: 250,                      // ohm (±15) — manual
    supMin: 1.4, supMax: 7.0,             // kgf/cm² — manual
    cursoMin: 10, cursoMax: 150,          // mm — manual
    linearidade: 1.0,                     // ±% F.E. — manual
    histerese: 1.0,                       // ±% F.E. — manual
    sensibilidade: 0.2,                   // ±% F.E. — manual
    repetibilidade: 0.5,                  // ±% F.E. — manual
    consumo: 2.5,                         // NL/min com suprimento de 1,4 — manual
    capacidade: 80,                       // NL/min com suprimento de 1,4 — manual
    massa: 2.7,                           // kg — manual
    protecao: 'IP66',
    conexaoAr: '1/4" NPT', conexaoManometro: '1/8" NPT', eletroduto: 'G 1/2"',
    marcasPino: [20, 30, 40, 60],         // mm — marcas da alavanca (foto: 10~20, 30, 40, 60)
  },
  atuador: {
    tipo: 'diafragma com retorno por mola, ar abre (falha fecha)',   // interpretação das fotos
    area: 200,                            // cm² — exemplo
    molaMin: 0.2, molaMax: 1.0,           // kgf/cm² (3 a 15 psi) — exemplo (faixa padrão)
    curso: 19.05,                         // mm (3/4") — foto: plaqueta "CURSO 3/4"
    volumeMorto: 0.25,                    // litros — exemplo
  },
  valvula: {
    tipo: 'globo sede simples, flangeada', dn: '3/4"', classe: '150', material: 'ASTM A216 WCB', // foto
    faceAFace: 184,                       // mm — norma (ISA-75.08.01, 3/4" classe 150)
    flangeDiam: 98.4,                     // mm (3,88") — ASME B16.5, 3/4" classe 150 (confira no catálogo da válvula)
    cv: 6.0,                              // exemplo
    rangeabilidade: 50,                   // exemplo (igual porcentagem 50:1)
  },
  filtroRegulador: {
    tipo: 'filtro regulador 1/4" com copo e dreno', // foto
    faixaMin: 0.5, faixaMax: 8.5,         // kgf/cm² — exemplo
  },
  processo: {
    redeAr: 7.0,                          // kgf/cm² — exemplo
    bombaP0: 3.0,                         // bar com vazão zero — exemplo
    perdaLinha: 0.0463,                   // bar/(m³/h)² — exemplo (dá 6 m³/h com a válvula toda aberta)
    ftMax: 8.0,                           // m³/h — fundo de escala do transmissor de vazão (exemplo)
  },
};
CAT.valvula.kv = CAT.valvula.cv * 0.865;   // Kv = 0,865 · Cv

module.exports = { CAT };
