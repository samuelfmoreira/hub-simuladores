// ============================================================================
//  pt100.js — Sensor Pt100 conforme IEC 60751 (o mesmo do TR66)
// ----------------------------------------------------------------------------
//  O datasheet do TR66 (TI284T, pág. 2) diz:
//    "Pt100 ... resistência de 100 Ω a 0 °C e coeficiente α = 0,003851 °C⁻¹"
//  A curva completa R(t) é a equação de Callendar-Van Dusen:
//
//    t >= 0 °C :  R(t) = R0 · (1 + A·t + B·t²)
//    t <  0 °C :  R(t) = R0 · (1 + A·t + B·t² + C·(t − 100)·t³)
//
//  Os coeficientes abaixo são os da norma IEC 60751 para α = 0,003851.
// ============================================================================

const R0 = 100.0;          // Ω a 0 °C
const A = 3.9083e-3;       // °C⁻¹
const B = -5.775e-7;       // °C⁻²
const C = -4.183e-12;      // °C⁻⁴ (só vale abaixo de 0 °C)

/** Temperatura (°C) -> resistência (Ω) */
function resistencia(t) {
  if (t >= 0) return R0 * (1 + A * t + B * t * t);
  return R0 * (1 + A * t + B * t * t + C * (t - 100) * t * t * t);
}

/** Resistência (Ω) -> temperatura (°C). É a conta que o transmissor faz. */
function temperatura(r) {
  if (r >= R0) {
    // Para t >= 0 a equação é do 2º grau: resolve direto (Bhaskara).
    const disc = A * A - 4 * B * (1 - r / R0);
    return (-A + Math.sqrt(disc)) / (2 * B);
  }
  // Para t < 0 não há fórmula fechada: método de Newton (converge em 4-5 voltas).
  let t = (r / R0 - 1) / A;
  for (let i = 0; i < 12; i++) {
    const f = resistencia(t) - r;
    const df = R0 * (A + 2 * B * t + C * (4 * t * t * t - 300 * t * t));
    t -= f / df;
  }
  return t;
}

// ----------------------------------------------------------------------------
//  Classes de tolerância — tabela "Accuracy" do datasheet (pág. 5)
//    Cl. AA (antiga 1/3 B): ±(0,10 + 0,0017·|t|)
//    Cl. A                : ±(0,15 + 0,002 ·|t|)
//    Cl. B                : ±(0,30 + 0,005 ·|t|)
// ----------------------------------------------------------------------------
const CLASSES = {
  AA: { a: 0.10, b: 0.0017, nome: 'AA (1/3 B)' },
  A: { a: 0.15, b: 0.002, nome: 'A' },
  B: { a: 0.30, b: 0.005, nome: 'B' },
};

/** Tolerância máxima (± °C) da classe na temperatura t */
function tolerancia(classe, t) {
  const c = CLASSES[classe] || CLASSES.A;
  return c.a + c.b * Math.abs(t);
}

// ----------------------------------------------------------------------------
//  Opções de sensor do código de pedido (pág. 17, "RTD; wire; meas. range; class")
//    faixa   = faixa de medição do elemento
//    valCl   = faixa em que a classe indicada é garantida
// ----------------------------------------------------------------------------
const SENSORES = {
  A: { desc: '1x Pt100 WW; 3 fios; -200/600 °C; Cl. A', tipo: 'WW', fios: 3, classe: 'A', faixa: [-200, 600], valCl: [-200, 600] },
  C: { desc: '1x Pt100 WW; 4 fios; -200/600 °C; Cl. A', tipo: 'WW', fios: 4, classe: 'A', faixa: [-200, 600], valCl: [-200, 600] },
  G: { desc: '1x Pt100 WW; 4 fios; -200/600 °C; Cl. 1/3B (0/250 °C)', tipo: 'WW', fios: 4, classe: 'AA', faixa: [-200, 600], valCl: [0, 250] },
  2: { desc: '1x Pt100 TF; 3 fios; -50/400 °C; Cl. A (-50/250 °C)', tipo: 'TF', fios: 3, classe: 'A', faixa: [-50, 400], valCl: [-50, 250] },
  3: { desc: '1x Pt100 TF; 4 fios; -50/400 °C; Cl. A (-50/250 °C)', tipo: 'TF', fios: 4, classe: 'A', faixa: [-50, 400], valCl: [-50, 250] },
  7: { desc: '1x Pt100 TF; 4 fios; -50/400 °C; Cl. 1/3B (0/150 °C)', tipo: 'TF', fios: 4, classe: 'AA', faixa: [-50, 400], valCl: [0, 150] },
};

/**
 * Tolerância efetiva: dentro da faixa de validade vale a classe pedida;
 * fora dela o datasheet só garante a classe B (ver gráfico da pág. 5).
 */
function toleranciaSensor(codigo, t) {
  const s = SENSORES[codigo] || SENSORES.A;
  const dentro = t >= s.valCl[0] && t <= s.valCl[1];
  return tolerancia(dentro ? s.classe : 'B', t);
}

module.exports = { R0, A, B, C, resistencia, temperatura, tolerancia, toleranciaSensor, CLASSES, SENSORES };
