'use strict';
// Mapa Modbus TCP. O simulador é o cliente (mestre); o CLP é o servidor (escravo).
// Uma variável por sinal. Criar todos os endereços no CLP é opcional.
//  ESCRITA: o simulador escreve Holding Registers (FC16/FC06)  → no CODESYS aparecem como entradas (%IW)
//  LEITURA: o simulador lê Input Registers (FC04)              → no CODESYS são as saídas (%QW)
const ESCRITA = [
  { end: 0, nome: 'ZT_101', desc: 'Posição real da haste', escala: 100, un: '%', de: (r) => r.pos },
  { end: 1, nome: 'FT_101', desc: 'Vazão', escala: 100, un: 'm³/h', de: (r) => r.q },
  { end: 2, nome: 'PT_101', desc: 'Pressão a montante da válvula', escala: 100, un: 'bar', de: (r) => r.p1 },
  { end: 3, nome: 'PT_102', desc: 'Pressão a jusante da válvula', escala: 100, un: 'bar', de: (r) => r.p2 },
  { end: 4, nome: 'PT_ATU', desc: 'Pressão no atuador (OUT1)', escala: 100, un: 'kgf/cm²', de: (r) => r.pAtu },
  { end: 5, nome: 'PT_SUP', desc: 'Pressão de suprimento', escala: 100, un: 'kgf/cm²', de: (r) => r.pSup },
  { end: 6, nome: 'II_101', desc: 'Corrente no posicionador', escala: 100, un: 'mA', de: (r) => r.iLoop },
  { end: 7, nome: 'ZSC_101', desc: 'Válvula fechada (fim de curso)', escala: 1, un: '0/1', de: (r) => (r.fechada ? 1 : 0) },
  { end: 8, nome: 'ZSO_101', desc: 'Válvula aberta (fim de curso)', escala: 1, un: '0/1', de: (r) => (r.aberta ? 1 : 0) },
  { end: 9, nome: 'BOMBA_LIGADA', desc: 'Bomba em funcionamento', escala: 1, un: '0/1', de: (r) => (r.nBomba > 0.5 ? 1 : 0) },
  { end: 10, nome: 'CHAVE_REMOTO', desc: 'Chave Local/Remoto em Remoto', escala: 1, un: '0/1', de: (r) => (r.chave === 'REMOTO' ? 1 : 0) },
];
const LEITURA = [
  { end: 0, nome: 'FY_101', desc: 'Saída para a válvula (0 a 100,00 % = 4 a 20 mA)', escala: 100, un: '%' },
  { end: 1, nome: 'CMD_BOMBA', desc: 'Comando de ligar a bomba', escala: 1, un: '0/1' },
];
module.exports = { ESCRITA, LEITURA };
