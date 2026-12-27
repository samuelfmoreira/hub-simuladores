'use strict';
// Mapa Modbus TCP. O simulador é o cliente (mestre); o CLP é o servidor (escravo, porta 502).
// Uma variável por sinal. Criar todos os endereços no CLP é opcional: o que faltar fica em 0 e a conexão continua.
//  ESCRITA: o simulador escreve Holding Registers (FC16)  → no CODESYS aparecem como entradas (%IW)
//  LEITURA: o simulador lê Input Registers (FC04)         → no CODESYS são as saídas (%QW)
// Endereços 0 a 6: a medição já convertida com a escala de projeto (0 a 25 L/min, 0 a 4 bar, 0 a 80 cm, 0 a 100 °C). Endereços 14 a 19: a corrente crua de cada
// malha, para quem quiser fazer a escala no programa do CLP. As duas saem dos mesmos 4 a 20 mA: instrumento mal configurado erra nas duas.
// O inversor CFW500 NÃO passa por aqui: ele fala EtherNet/IP direto com o CLP (arquivo EDS em eds/).
const ESCRITA = [
  { end: 0, nome: 'FIT_01', desc: 'Vazão de recalque', escala: 100, un: 'L/min', de: (r, n) => n.lido('FIT') },
  { end: 1, nome: 'PT_01', desc: 'Pressão de recalque', escala: 1000, un: 'bar', de: (r, n) => n.lido('PT') },
  { end: 2, nome: 'LT_01', desc: 'Nível do TQ-02 (ultrassom)', escala: 10, un: 'cm', de: (r, n) => n.lido('LT1') },
  { end: 3, nome: 'LT_02', desc: 'Nível do TQ-02 (hidrostático)', escala: 10, un: 'cm', de: (r, n) => n.lido('LT2') },
  { end: 4, nome: 'TT_01', desc: 'Temperatura na saída do aquecedor', escala: 100, un: '°C', de: (r, n) => n.lido('TT') },
  { end: 5, nome: 'TT_02', desc: 'Temperatura do reservatório', escala: 100, un: '°C', de: (r, n) => n.lido('TT2') },
  { end: 6, nome: 'ZT_01', desc: 'Posição da válvula FV-01', escala: 100, un: '%', de: (r, n) => n.lido('ZT') },
  { end: 7, nome: 'LSH_01', desc: 'Nível alto do TQ-02 (chave)', escala: 1, un: '0/1', de: (r) => (r.lsh ? 1 : 0) },
  { end: 8, nome: 'LSL_01', desc: 'Nível baixo do TQ-02 (chave)', escala: 1, un: '0/1', de: (r) => (r.lsl ? 1 : 0) },
  { end: 9, nome: 'FSL_01', desc: 'Vazão baixa no aquecedor (chave)', escala: 1, un: '0/1', de: (r) => (r.fsl ? 1 : 0) },
  { end: 10, nome: 'TSHH_01', desc: 'Termostato de segurança atuado', escala: 1, un: '0/1', de: (r) => (r.termico ? 1 : 0) },
  { end: 11, nome: 'K2_AQUEC', desc: 'Contator do aquecedor fechado', escala: 1, un: '0/1', de: (r) => (r.k2 ? 1 : 0) },
  { end: 12, nome: 'SI_01', desc: 'Frequência de saída do inversor', escala: 10, un: 'Hz', de: (r) => Math.abs(r.inv.f) },
  { end: 13, nome: 'II_01', desc: 'Corrente do motor da bomba', escala: 100, un: 'A', de: (r) => r.inv.i },
  { end: 14, nome: 'FIT_01_mA', desc: 'Corrente da malha do FIT-01 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.FIT.mA },
  { end: 15, nome: 'PT_01_mA', desc: 'Corrente da malha do PT-01 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.PT.mA },
  { end: 16, nome: 'LT_01_mA', desc: 'Corrente da malha do LT-01 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.LT1.mA },
  { end: 17, nome: 'LT_02_mA', desc: 'Corrente da malha do LT-02 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.LT2.mA },
  { end: 18, nome: 'TT_01_mA', desc: 'Corrente da malha do TT-01 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.TT.mA },
  { end: 19, nome: 'TT_02_mA', desc: 'Corrente da malha do TT-02 (o que o cartão analógico do CLP recebe), µA', escala: 1000, un: 'mA', de: (r) => r.tx.TT2.mA },
];
const LEITURA = [
  { end: 0, nome: 'FY_01', desc: 'Saída para a válvula FV-01 (0 a 100,00 % = 4 a 20 mA)', escala: 100, un: '%' },
  { end: 1, nome: 'TY_01', desc: 'Saída para a potência do aquecedor (0 a 100,00 %)', escala: 100, un: '%' },
  { end: 2, nome: 'SY_01', desc: 'Saída analógica para a AI1 do inversor (0 a 100,00 % = 0 a 10 V). Só se não usar EtherNet/IP', escala: 100, un: '%' },
  { end: 3, nome: 'CMD_B01', desc: 'Saída digital para a DI1 do inversor (Gira/Para). Só se não usar EtherNet/IP', escala: 1, un: '0/1' },
];
module.exports = { ESCRITA, LEITURA };
