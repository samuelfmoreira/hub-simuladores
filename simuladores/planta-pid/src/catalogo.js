'use strict';
// Planta piloto de controle PID — dados de projeto (o que é de catálogo e o que é valor de exemplo está em docs/fontes.md).
// Unidades: vazão em L/min, pressão em bar, nível em cm, temperatura em °C, volume em L, potência em kW.
const CAT = {
  // ---- bomba centrífuga B-01 com motor 1,5 kW 4 polos (parâmetros de fábrica do CFW500: 4,3 A · 1710 rpm · 60 Hz)
  bomba: { nNom: 1710, p0: 2.0, qLivre: 40, kTorque: 1.84e-4, tAtrito: 0.06, j: 0.0012 },   // p0: pressão de shut-off a 1710 rpm; torque = kTorque·ω² (≈ 70 % do nominal)
  // ---- tubulação de 1" e válvula de controle FV-01 (globo DN25 com interno reduzido, igual porcentagem R = 50, ar para abrir: falha fecha)
  linha: { kTubo: 1.0e-3, hEstatica: 0.12, tauQ: 0.35 },           // bar/(L/min)²; coluna até a entrada do TQ-02 (bar); inércia da coluna (s)
  valvula: { kvs: 26.7, R: 50, tau: 1.2, taxa: 25, bandaMorta: 0.3, agarra: 4 },   // Kvs 1,6 m³/h = 26,7 L/min/√bar; %/s; %
  // ---- vaso de processo TQ-02 (inox, com visor de nível): Ø 300 mm × 800 mm → 0,707 L/cm
  tq2: { diam: 0.30, altura: 80, lPorCm: 0.7069, ladrao: 78, kSaida: 23.0, h0: 20 },   // saída por gravidade pela HV-01: Q = kSaida·abertura·√((h+h0)/100)
  tq1: { volumeTotal: 150 },                                        // água total da planta (L)
  // ---- aquecedor de passagem TQ-03 com banco de resistências 12 kW (3 × 4 kW) e unidade de potência tiristorizada TY-01
  aquecedor: { volume: 4.0, potencia: 12.0, ua: 0.004, vTubo: 0.6, tauPoco: 6.0, tshh: 85, qMin: 1.5 },   // UA em kW/°C; tubo até o TT-01 (L); constante do poço (s)
  resfriador: { efic: 0.75, eficSemVent: 0.15, liga: 30 },         // radiador com ventilador no retorno
  ambiente: 25,
  // ---- chaves
  chaves: { lsh: 70, lsl: 8 },
};
// Transmissores: faixa calibrada (LRV, URV), amortecimento (s) e ruído (em % da faixa).
const TX = {
  FIT: { tag: 'FIT-01', nome: 'Vazão de recalque', tipo: 'E+H Proline Promag W 10 DN25', un: 'L/min', lo: 0, hi: 25, amort: 0.5, ruido: 0.35, casas: 2 },
  PT: { tag: 'PT-01', nome: 'Pressão de recalque', tipo: 'Smar LD301 manométrico', un: 'bar', lo: 0, hi: 4, amort: 0.2, ruido: 0.12, casas: 3 },
  LT1: { tag: 'LT-01', nome: 'Nível do TQ-02 (ultrassom)', tipo: 'VEGASON 61', un: 'cm', lo: 0, hi: 80, amort: 1.0, ruido: 0.10, casas: 1 },
  LT2: { tag: 'LT-02', nome: 'Nível do TQ-02 (hidrostático)', tipo: 'Smar LD301 flangeado', un: 'cm', lo: 0, hi: 80, amort: 0.5, ruido: 0.05, casas: 1 },
  TT: { tag: 'TT-01', nome: 'Temperatura na saída do aquecedor', tipo: 'Omnigrad S TR66 + iTEMP TMT182', un: '°C', lo: 0, hi: 100, amort: 0.5, ruido: 0.04, casas: 2 },
  TT2: { tag: 'TT-02', nome: 'Temperatura do reservatório', tipo: 'Pt100 + Smar TT301', un: '°C', lo: 0, hi: 100, amort: 0.5, ruido: 0.04, casas: 2 },
  ZT: { tag: 'ZT-01', nome: 'Posição da válvula FV-01', tipo: 'Realimentação do Smar FY301', un: '%', lo: 0, hi: 100, amort: 0.1, ruido: 0.03, casas: 1 },
};
// Malhas (controladores internos). Ganho Kc em %/% (saída por faixa do transmissor), Ti e Td em segundos.
const LACOS = {
  FIC: { tag: 'FIC-01', nome: 'Vazão', pv: 'FIT', saidas: ['FV', 'SC'], saida: 'FV', acao: 'reversa', kc: 0.6, ti: 1.5, td: 0, sp: 10 },
  PIC: { tag: 'PIC-01', nome: 'Pressão', pv: 'PT', saidas: ['SC'], saida: 'SC', acao: 'reversa', kc: 0.8, ti: 0.6, td: 0, sp: 1.2 },
  LIC: { tag: 'LIC-01', nome: 'Nível', pv: 'LT1', saidas: ['FV', 'SC', 'FIC'], saida: 'FV', acao: 'reversa', kc: 6.0, ti: 120, td: 0, sp: 40 },
  TIC: { tag: 'TIC-01', nome: 'Temperatura', pv: 'TT', saidas: ['TY'], saida: 'TY', acao: 'reversa', kc: 3.0, ti: 30, td: 4, sp: 40 },
};
const ATUADORES = {
  FV: { tag: 'FV-01', nome: 'Válvula de controle (FY-01)', un: '%' },
  SC: { tag: 'SC-01', nome: 'Velocidade da bomba (CFW500)', un: '%' },   // 0 a 100 % = 0 a 60 Hz
  TY: { tag: 'TY-01', nome: 'Potência do aquecedor', un: '%' },
};
const FALHAS = [
  { id: 1, nome: 'Válvula FV-01 agarrando', pista: 'A vazão anda em degraus e a malha oscila em dente de serra, mesmo com ganho baixo.', causa: 'Gaxeta apertada demais: a haste só se move quando o erro vence o atrito (agarramento de 4 %).' },
  { id: 2, nome: 'Falta de ar no posicionador', pista: 'A saída do controlador sobe até 100 % e a vazão continua em zero.', causa: 'Sem ar de instrumentos a válvula vai para a posição de falha: fechada (ar para abrir).' },
  { id: 3, nome: 'Ruído no medidor de vazão', pista: 'O FIT-01 treme muito e a válvula não para de mexer.', causa: 'Aterramento ruim do medidor eletromagnético. Na prática: anéis de aterramento; enquanto isso, mais Flow damping no Promag W 10.' },
  { id: 4, nome: 'Eco falso no LT-01', pista: 'Com o nível abaixo de 50 cm, o ultrassom marca 55 cm parado enquanto o LT-02 continua mudando.', causa: 'Um suporte dentro do tanque, a 0,55 m do sensor, devolve um eco mais forte que o da água. No VEGASON 61 resolve-se em Serviço ▸ Supressão de sinais de interferência.' },
  { id: 5, nome: 'PT100 do TT-01 aberto', pista: 'A temperatura salta para o fim da escala e o TT-01 manda 21,0 mA.', causa: 'Fio do sensor rompido: o transmissor sinaliza falha para cima (burnout), e o controlador corta o aquecimento.' },
  { id: 6, nome: 'Tomada do PT-01 entupida', pista: 'A pressão não muda quando a bomba muda de velocidade.', causa: 'Tomada de impulso obstruída: o transmissor fica com a última pressão presa.' },
  { id: 7, nome: 'Uma resistência queimada', pista: 'Com 100 % de saída, a temperatura sobe menos do que antes.', causa: 'Uma das três resistências abriu: a potência máxima caiu para 2/3 (o ganho do processo mudou).' },
  { id: 8, nome: 'Rotor da bomba desgastado', pista: 'Para a mesma velocidade, a pressão e a vazão ficaram menores.', causa: 'Desgaste do rotor: a curva da bomba caiu 30 %.' },
  { id: 9, nome: 'Vazamento no TQ-02', pista: 'Com a HV-01 fechada, o nível cai devagar.', causa: 'Vazamento no flange de fundo: uma saída que o operador não vê.' },
  { id: 10, nome: 'Zero do LT-02 deslocado', pista: 'LT-01 e LT-02 discordam sempre do mesmo tanto.', causa: 'Deriva de zero do sensor do LD301: cerca de +6 cm em toda a faixa. Corrige-se com o trim de zero (ZTRIM), com o tanque vazio.' },
  { id: 11, nome: 'Filtro Y entupido', pista: 'A vazão máxima caiu e a pressão no recalque subiu.', causa: 'Perda de carga extra na linha: o filtro precisa de limpeza.' },
  { id: 12, nome: 'Fio solto na segurança do aquecedor (X1:22)', pista: 'Há vazão e nível, o termostato está normal, mas o contator K2 não fecha. Siga os 24 Vcc com o multímetro.', causa: 'Fio mal apertado no borne X1:22, depois do contato do FSL-01: 24 V em X1:21 e nada em X1:22. O K2 fica sem bobina.' },
  { id: 13, nome: 'Malha do PT-01 aberta (X1:3)', pista: 'A pressão foi para baixo de zero na sala de controle e o PT-01 está em 0 mA, não em 4 mA.', causa: 'Fio solto no borne X1:3: sem os 24 V o transmissor a dois fios apaga e a malha vai a 0 mA. Quatro miliampères seria pressão zero; zero miliampère é malha aberta.' },
];
module.exports = { CAT, TX, LACOS, ATUADORES, FALHAS };
