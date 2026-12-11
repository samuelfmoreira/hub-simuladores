/**
 * FORMATO DO SINAL ANALÓGICO NO REGISTRO MODBUS
 * Cada cartão analógico entrega a corrente de um jeito. Escolha (aba Rede) o que o seu CLP usa.
 */
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const FORMATOS = {
  uA: { rotulo: 'µA — 4000…20000 (mA × 1000)', fundo: null },
  c27648: { rotulo: 'Contagem 0…27648 (4–20 mA)', fundo: 27648 },
  c30000: { rotulo: 'Contagem 0…30000 (4–20 mA)', fundo: 30000 },
  c32767: { rotulo: 'Contagem 0…32767 (4–20 mA)', fundo: 32767 },
  c4095: { rotulo: 'Contagem 0…4095 — 12 bits (4–20 mA)', fundo: 4095 },
};
/** corrente (mA) → valor de 16 bits que vai no registro */
function maParaRegistro(mA, formato) {
  const f = FORMATOS[formato] || FORMATOS.uA;
  if (!f.fundo) return clamp(Math.round(mA * 1000), 0, 65535);
  const v = clamp(Math.round((mA - 4) / 16 * f.fundo), -32768, 32767);     // INT: abaixo de 4 mA fica negativo
  return v & 0xFFFF;
}
/** valor de 16 bits lido do registro → corrente (mA) */
function registroParaMa(reg, formato) {
  const f = FORMATOS[formato] || FORMATOS.uA;
  if (!f.fundo) return clamp(reg / 1000, 0, 24);
  const v = reg > 32767 ? reg - 65536 : reg;
  return clamp(4 + v / f.fundo * 16, 0, 24);
}

module.exports = { FORMATOS, maParaRegistro, registroParaMa };
