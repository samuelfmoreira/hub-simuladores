'use strict';
/**
 * Catálogo de sensores e de peças da Bancada de Sensores.
 * FONTE ÚNICA: a tela, a física, a ligação elétrica e o guia leem daqui. Não escreva dado de sensor em outro lugar.
 *
 * Cada número de alcance, luz, saída e ajuste veio da folha de dados do fabricante (campo "fonte").
 * O que NÃO veio de folha de dados está marcado em "didatico" (é aproximação para a aula).
 *
 * tipo:   difuso | bgs | retro | barreira | fibra-barreira | fibra-difusa | indutivo | capacitivo
 * saida:  PNP | NPN | PP (push-pull: fornece +V ligado e 0 V desligado)
 * logica: LD (chave Light-ON/Dark-ON) | QQ (preto = Q, branco = Q negado) | NA | NANF (preto = NA, branco = NF)
 * fios:   condutores do cabo, na ordem em que aparecem na bancada de ligação
 */

const F_PNP3 = [{ t: 'bn', cor: 'marrom', fn: '+V' }, { t: 'bu', cor: 'azul', fn: '0 V' }, { t: 'bk', cor: 'preto', fn: 'saída' }];
const F_4 = (fnBk, fnWh) => [{ t: 'bn', cor: 'marrom', fn: '+V (L+)' }, { t: 'bu', cor: 'azul', fn: '0 V (M)' }, { t: 'bk', cor: 'preto', fn: fnBk }, { t: 'wh', cor: 'branco', fn: fnWh }];
const F_EMISSOR = [{ t: 'ebn', cor: 'marrom', fn: '+V do emissor' }, { t: 'ebu', cor: 'azul', fn: '0 V do emissor' }];

const U = {
  e3z: 'Omron, folha de dados E3Z (ia.omron.com, família 407)',
  e3x: 'Omron, folha de dados E3X-HD e página de especificação das fibras E32-T11R / E32-D11R',
  e2e: 'Omron, folha de dados E2E (cilíndrico, CC 3 fios)',
  e2k: 'Omron, folha de dados E2K-C',
  w16: 'SICK, visão geral da família W16 e folhas de dados WTB16P / WLA16P / WSE16P',
  ime: 'SICK, folhas de dados IME12 / IME18',
  cm: 'SICK, folhas de dados CM18 / CM30 e manual de operação',
  pzg: 'Keyence, manual de instruções e especificações da série PZ-G',
};

// ------------------------------------------------------------------ famílias (o que é igual em todos os modelos)
const FAM = {
  E3Z: { fab: 'Omron', alimentacao: '12 a 24 Vcc ±10 %', carga: '100 mA máx.', residual: '1 V (até 10 mA), 2 V (10 a 100 mA)', resposta: '1 ms',
    ajuste: 'trimpot', ajusteTxt: 'Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON',
    leds: [{ id: 'op', cor: 'laranja', nome: 'Indicador de operação' }, { id: 'est', cor: 'verde', nome: 'Indicador de estabilidade' }], corpo: 'retangular', fonte: U.e3z },
  PZG: { fab: 'Keyence', alimentacao: '10 a 30 Vcc', carga: '100 mA máx.', residual: '1 V máx.', resposta: '500 µs',
    ajuste: 'trimpot', ajusteTxt: 'Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON)',
    leds: [{ id: 'op', cor: 'laranja', nome: 'Indicador de saída' }, { id: 'est', cor: 'verde', nome: 'Indicador de operação estável' }], corpo: 'retangular', fonte: U.pzg },
  W16: { fab: 'SICK', alimentacao: '10 a 30 Vcc', carga: '100 mA máx.', residual: 'aprox. UB − 2,5 V em nível alto', resposta: '—',
    leds: [{ id: 'pw', cor: 'verde', nome: 'LED verde: alimentação' }, { id: 'luz', cor: 'amarelo', nome: 'LED amarelo: luz recebida' }, { id: 'bp', cor: 'azul', nome: 'BluePilot' }], corpo: 'w16', fonte: U.w16 },
  E3X: { fab: 'Omron', alimentacao: '10 a 30 Vcc', carga: '100 mA máx.', residual: '2 V máx.', resposta: '1 ms (modo Standard)',
    ajuste: 'botoes', ajusteTxt: 'Botões UP, DOWN, MODE, L/D e TUNE (Smart Tuning de 2 pontos)',
    leds: [{ id: 'op', cor: 'laranja', nome: 'Indicador OUT' }], corpo: 'amplificador', fonte: U.e3x },
  E2E: { fab: 'Omron', alimentacao: '12 a 24 Vcc', carga: '200 mA máx.', residual: '2 V máx.', resposta: '—', ajuste: 'nenhum', ajusteTxt: 'Sem ajuste: a distância é fixa',
    leds: [{ id: 'op', cor: 'amarelo', nome: 'Indicador de operação' }], corpo: 'cilindro', fonte: U.e2e },
  IME: { fab: 'SICK', alimentacao: '10 a 30 Vcc', carga: '200 mA máx.', residual: '≤ 2 V', resposta: '—', ajuste: 'nenhum', ajusteTxt: 'Sem ajuste: a distância é fixa',
    leds: [{ id: 'op', cor: 'amarelo', nome: 'LED de indicação' }], corpo: 'cilindro', fonte: U.ime },
  E2K: { fab: 'Omron', alimentacao: '10 a 40 Vcc', carga: '200 mA máx.', residual: '2 V máx.', resposta: '—', ajuste: 'pot-cap', ajusteTxt: 'Ajuste de sensibilidade (parafuso)',
    leds: [{ id: 'op', cor: 'vermelho', nome: 'Indicador de detecção' }], corpo: 'cilindro', fonte: U.e2k },
  CM: { fab: 'SICK', alimentacao: '10 a 36 Vcc', carga: '200 mA máx.', residual: '≤ 2,5 V', resposta: '—', ajuste: 'pot-cap', ajusteTxt: 'Potenciômetro de sensibilidade',
    leds: [{ id: 'op', cor: 'amarelo', nome: 'LED amarelo: saída ativa' }], corpo: 'cilindro', fonte: U.cm },
};

// ------------------------------------------------------------------ modelos
function par(base, npn, pnp) {           // gera a versão NPN e a PNP do mesmo sensor
  return [Object.assign({}, base, npn, { saida: 'NPN' }), Object.assign({}, base, pnp, { saida: 'PNP' })];
}
const LISTA = [
  // ---------- Omron E3Z (fotoelétrico com amplificador embutido)
  ...par({ familia: 'E3Z', tipo: 'difuso', logica: 'LD', fios: F_PNP3, dn: 100, dmin: 5, alvo: 'papel branco 100 × 100 mm', luz: 'LED infravermelho 870 nm', visivel: false,
    obs: 'Difuso de campo largo. Histerese de até 20 % da distância ajustada.' },
  { id: 'omron-e3z-d61', modelo: 'E3Z-D61' }, { id: 'omron-e3z-d81', modelo: 'E3Z-D81' }),
  ...par({ familia: 'E3Z', tipo: 'difuso', logica: 'LD', fios: F_PNP3, dn: 1000, dmin: 0, alvo: 'papel branco 300 × 300 mm', luz: 'LED infravermelho', visivel: false,
    obs: 'Difuso de longa distância (1 m). Enxerga o fundo com facilidade: exige ajuste do trimpot.' },
  { id: 'omron-e3z-d62', modelo: 'E3Z-D62' }, { id: 'omron-e3z-d82', modelo: 'E3Z-D82' }),
  ...par({ familia: 'E3Z', tipo: 'retro', logica: 'LD', fios: F_PNP3, dn: 4000, dmin: 100, alvo: 'refletor E39-R1S', luz: 'LED vermelho 660 nm', visivel: true, polarizado: true,
    obs: 'Retrorreflexivo com função MSR (filtro polarizado): peça brilhante não engana o sensor. Distância mínima até o refletor: 100 mm.' },
  { id: 'omron-e3z-r61', modelo: 'E3Z-R61' }, { id: 'omron-e3z-r81', modelo: 'E3Z-R81' }),
  ...par({ familia: 'E3Z', tipo: 'barreira', logica: 'LD', fios: F_PNP3.concat(F_EMISSOR), dn: 15000, dmin: 0, alvo: 'objeto opaco de 12 mm ou mais', luz: 'LED infravermelho 870 nm', visivel: false,
    obs: 'Barreira: emissor e receptor em corpos separados. O emissor tem só 2 fios (marrom e azul) e um LED vermelho de alimentação.' },
  { id: 'omron-e3z-t61', modelo: 'E3Z-T61' }, { id: 'omron-e3z-t81', modelo: 'E3Z-T81' }),

  // ---------- Keyence PZ-G
  ...par({ familia: 'PZG', tipo: 'difuso', logica: 'LD', fios: F_PNP3, dn: 1000, dmin: 0, alvo: 'papel branco 30 × 30 cm', luz: 'LED vermelho', visivel: true,
    obs: 'Difuso de longa distância (1 m), luz vermelha visível: dá para ver o ponto de luz na peça.' },
  { id: 'keyence-pz-g41n', modelo: 'PZ-G41N' }, { id: 'keyence-pz-g41p', modelo: 'PZ-G41P' }),
  ...par({ familia: 'PZG', tipo: 'difuso', logica: 'LD', fios: F_PNP3, dn: 300, dmin: 0, alvo: 'papel branco', luz: 'LED infravermelho', visivel: false,
    obs: 'Difuso de curta distância (300 mm).' },
  { id: 'keyence-pz-g42n', modelo: 'PZ-G42N' }, { id: 'keyence-pz-g42p', modelo: 'PZ-G42P' }),
  ...par({ familia: 'PZG', tipo: 'retro', logica: 'LD', fios: F_PNP3, dn: 4200, dmin: 100, alvo: 'refletor R-2L', luz: 'LED vermelho', visivel: true, polarizado: true,
    obs: 'Retrorreflexivo de longo alcance com função P.R.O. (polarizado). Faixa de 0,1 a 4,2 m com o refletor R-2L.' },
  { id: 'keyence-pz-g61n', modelo: 'PZ-G61N' }, { id: 'keyence-pz-g61p', modelo: 'PZ-G61P' }),
  ...par({ familia: 'PZG', tipo: 'barreira', logica: 'LD', fios: F_PNP3.concat(F_EMISSOR), dn: 20000, dmin: 0, alvo: 'objeto opaco', luz: 'LED vermelho', visivel: true,
    extraLeds: [{ id: 'rx', cor: 'vermelho', nome: 'Indicador de luz recebida (só barreira)' }],
    obs: 'Barreira de 20 m. O receptor tem um LED vermelho na frente que acende com o feixe alinhado.' },
  { id: 'keyence-pz-g51n', modelo: 'PZ-G51N' }, { id: 'keyence-pz-g51p', modelo: 'PZ-G51P' }),

  // ---------- SICK W16 (push-pull, conector M12 de 4 pinos)
  { id: 'sick-wtb16p', familia: 'W16', modelo: 'WTB16P-24161120A00', tipo: 'bgs', saida: 'PP', logica: 'QQ', fios: F_4('Q (pino 4): liga com objeto', 'Q̄ (pino 2): liga sem objeto'),
    dn: 1000, dmin: 10, alvo: 'objeto com 90 % de remissão (branco)', luz: 'PinPoint LED vermelho', visivel: true, ajuste: 'teach-turn',
    ajusteTxt: 'Teach-Turn: gire para mudar a distância de corte; o BluePilot (LEDs azuis) mostra onde ela está',
    obs: 'Difuso com supressão de fundo: corta por distância, quase sem depender da cor. Saída push-pull serve em entrada PNP e NPN.' },
  { id: 'sick-wla16p', familia: 'W16', modelo: 'WLA16P (W16)', tipo: 'retro', saida: 'PP', logica: 'QQ', fios: F_4('Q (pino 4): liga com feixe livre', 'Q̄ (pino 2): liga com feixe cortado'),
    dn: 10000, dmin: 0, alvo: 'refletor PL80A', luz: 'PinPoint LED vermelho', visivel: true, polarizado: true, ajuste: 'nenhum',
    ajusteTxt: 'Sem ajuste manual. O BluePilot ajuda no alinhamento com o refletor',
    obs: 'Retrorreflexivo por autocolimação: não tem distância mínima até o refletor (0 a 10 m).' },
  { id: 'sick-wse16p', familia: 'W16', modelo: 'WSE16P-24161100A00', tipo: 'barreira', saida: 'PP', logica: 'QQ', fios: F_4('Q (pino 4): liga com feixe livre', 'Q̄ (pino 2): liga com feixe cortado').concat(F_EMISSOR),
    dn: 45000, dmin: 0, alvo: 'objeto opaco', luz: 'PinPoint LED vermelho', visivel: true, ajuste: 'nenhum',
    ajusteTxt: 'Sem ajuste manual. O BluePilot ajuda no alinhamento com o emissor',
    obs: 'Barreira de 0 a 45 m. Reserva de sinal enorme em distância curta: não enxerga peça transparente.' },

  // ---------- Omron E3X-HD (amplificador de fibra óptica)
  ...par({ familia: 'E3X', tipo: 'fibra-barreira', logica: 'LD', fios: F_PNP3, dn: 1500, dmin: 0, alvo: 'par de fibras E32-T11R', luz: 'LED vermelho', visivel: true, cabeca: 'E32-T11R',
    obs: 'Amplificador com display duplo: nível de luz e limiar. Cabeças de fibra em barreira (uma de cada lado).' },
  { id: 'omron-e3x-hd11-t', modelo: 'E3X-HD11 + E32-T11R' }, { id: 'omron-e3x-hd41-t', modelo: 'E3X-HD41 + E32-T11R' }),
  ...par({ familia: 'E3X', tipo: 'fibra-difusa', logica: 'LD', fios: F_PNP3, dn: 520, dmin: 0, alvo: 'fibra reflexiva E32-D11R', luz: 'LED vermelho', visivel: true, cabeca: 'E32-D11R',
    obs: 'Amplificador com display duplo. Cabeça reflexiva única (emite e recebe pela mesma ponta).' },
  { id: 'omron-e3x-hd11-d', modelo: 'E3X-HD11 + E32-D11R' }, { id: 'omron-e3x-hd41-d', modelo: 'E3X-HD41 + E32-D11R' }),

  // ---------- indutivos
  ...par({ familia: 'E2E', tipo: 'indutivo', logica: 'NA', fios: F_PNP3, sn: 2, rosca: 'M12', faceado: true, alvo: 'ferro (objeto padrão da folha de dados)', obs: 'M12 blindado (faceado), 2 mm.' },
  { id: 'omron-e2e-x2e1', modelo: 'E2E-X2E1' }, { id: 'omron-e2e-x2f1', modelo: 'E2E-X2F1' }),
  ...par({ familia: 'E2E', tipo: 'indutivo', logica: 'NA', fios: F_PNP3, sn: 5, rosca: 'M12', faceado: false, alvo: 'ferro (objeto padrão da folha de dados)', obs: 'M12 não blindado, 5 mm. Precisa de área livre de metal ao redor da face.' },
  { id: 'omron-e2e-x5me1', modelo: 'E2E-X5ME1' }, { id: 'omron-e2e-x5mf1', modelo: 'E2E-X5MF1' }),
  ...par({ familia: 'E2E', tipo: 'indutivo', logica: 'NA', fios: F_PNP3, sn: 10, rosca: 'M18', faceado: false, alvo: 'ferro (objeto padrão da folha de dados)', obs: 'M18 não blindado, 10 mm.' },
  { id: 'omron-e2e-x10me1', modelo: 'E2E-X10ME1' }, { id: 'omron-e2e-x10mf1', modelo: 'E2E-X10MF1' }),
  ...par({ familia: 'IME', tipo: 'indutivo', logica: 'NA', fios: F_PNP3, sn: 4, rosca: 'M12', faceado: true, alvo: 'aço St37', obs: 'M12 faceado, Sn 4 mm, distância segura Sa 3,24 mm.' },
  { id: 'sick-ime12-04bns', modelo: 'IME12-04BNSZW2K' }, { id: 'sick-ime12-04bps', modelo: 'IME12-04BPSZC0S' }),
  ...par({ familia: 'IME', tipo: 'indutivo', logica: 'NA', fios: F_PNP3, sn: 8, rosca: 'M18', faceado: true, alvo: 'aço St37', obs: 'M18 faceado, Sn 8 mm, distância segura Sa 6,48 mm.' },
  { id: 'sick-ime18-08bns', modelo: 'IME18-08BNSZW2K' }, { id: 'sick-ime18-08bps', modelo: 'IME18-08BPSZC0S' }),

  // ---------- capacitivos
  ...par({ familia: 'E2K', tipo: 'capacitivo', logica: 'NA', fios: F_PNP3, sn: 25, smin: 3, rosca: 'Ø 34 mm', faceado: false, alvo: 'chapa de metal aterrada 50 × 50 × 1 mm',
    obs: 'Capacitivo de longa distância, não blindado. Detecta condutores e dielétricos (vidro, madeira, água, óleo, plástico). Faixa ajustável: 3 a 25 mm.' },
  { id: 'omron-e2k-c25me1', modelo: 'E2K-C25ME1' }, { id: 'omron-e2k-c25mf1', modelo: 'E2K-C25MF1' }),
  { id: 'sick-cm18-08bpp', familia: 'CM', modelo: 'CM18-08BPP-EC1', tipo: 'capacitivo', saida: 'PNP', logica: 'NANF', fios: F_4('NA (pino 4)', 'NF (pino 2)'), sn: 8, smin: 1, rosca: 'M18', faceado: true,
    alvo: 'chapa de metal aterrada', obs: 'M18 faceado, alcance de 0 a 8 mm, ajustado no potenciômetro. Saída complementar: NA no preto e NF no branco.' },
  { id: 'sick-cm30-16bnp', familia: 'CM', modelo: 'CM30-16BNP-EC1', tipo: 'capacitivo', saida: 'NPN', logica: 'NANF', fios: F_4('NA (pino 4)', 'NF (pino 2)'), sn: 16, smin: 2, rosca: 'M30', faceado: true,
    alvo: 'chapa de metal aterrada', obs: 'M30 faceado, até 16 mm. Saída NPN complementar.' },
  { id: 'sick-cm30-25npp', familia: 'CM', modelo: 'CM30-25NPP-EC1', tipo: 'capacitivo', saida: 'PNP', logica: 'NANF', fios: F_4('NA (pino 4)', 'NF (pino 2)'), sn: 25, smin: 4, rosca: 'M30', faceado: false,
    alvo: 'chapa de metal aterrada', obs: 'M30 não faceado, até 25 mm. Saída PNP complementar.' },
];

const NOME_TIPO = {
  difuso: 'Fotoelétrico difuso (reflexivo)', bgs: 'Fotoelétrico difuso com supressão de fundo', retro: 'Fotoelétrico retrorreflexivo (com espelho)', barreira: 'Fotoelétrico de barreira (emissor + receptor)',
  'fibra-barreira': 'Fibra óptica em barreira', 'fibra-difusa': 'Fibra óptica reflexiva', indutivo: 'Indutivo', capacitivo: 'Capacitivo',
};
const GRUPO = { difuso: 'Fotoelétricos', bgs: 'Fotoelétricos', retro: 'Fotoelétricos', barreira: 'Fotoelétricos', 'fibra-barreira': 'Fibra óptica', 'fibra-difusa': 'Fibra óptica', indutivo: 'Indutivos', capacitivo: 'Capacitivos' };

const SENSORES = LISTA.map((s) => {
  const f = FAM[s.familia];
  const o = Object.assign({ fab: f.fab, alimentacao: f.alimentacao, carga: f.carga, residual: f.residual, resposta: f.resposta, ajuste: f.ajuste, ajusteTxt: f.ajusteTxt, corpo: f.corpo, fonte: f.fonte }, s);
  o.leds = f.leds.concat(s.extraLeds || []);
  o.nomeTipo = NOME_TIPO[s.tipo]; o.grupo = GRUPO[s.tipo];
  o.optico = !['indutivo', 'capacitivo'].includes(s.tipo);
  o.alcanceTxt = o.optico ? (o.dn >= 1000 ? `${String(o.dn / 1000).replace('.', ',')} m` : `${o.dn} mm`) : (s.tipo === 'capacitivo' ? `${o.smin} a ${o.sn} mm (ajustável)` : `${o.sn} mm`);
  return o;
});
const POR_ID = Object.fromEntries(SENSORES.map((s) => [s.id, s]));

// ------------------------------------------------------------------ peças que passam na esteira
// rho = refletância difusa (0 a 1) · brilho = parcela espelhada · tau = luz que atravessa a peça
// metal = fator de redução para sensor indutivo (aço = 1) · cap = fator para sensor capacitivo (metal aterrado = 1)
// Fatores de redução do indutivo: valores de referência da SICK (aço St37 1 · inox V2A ~0,8 · alumínio ~0,45).
// Refletâncias 90 % (branco) e 6 % (preto): as mesmas referências das curvas do W16. O restante é didático.
const PECAS = [
  { id: 'papelao', nome: 'Caixa de papelão', curto: 'Papelão', cor: '#B08A5A', forma: 'caixa', comp: 0.09, rho: 0.55, brilho: 0, tau: 0, metal: 0, cap: 0.3 },
  { id: 'branco', nome: 'Bloco de plástico branco', curto: 'Plástico branco', cor: '#F2F2EE', forma: 'bloco', comp: 0.07, rho: 0.9, brilho: 0.05, tau: 0, metal: 0, cap: 0.4 },
  { id: 'preto', nome: 'Bloco de borracha preta', curto: 'Borracha preta', cor: '#1B1C1E', forma: 'bloco', comp: 0.07, rho: 0.06, brilho: 0, tau: 0, metal: 0, cap: 0.35 },
  { id: 'aco', nome: 'Peça de aço carbono', curto: 'Aço', cor: '#6F767C', forma: 'cilindro', comp: 0.06, rho: 0.35, brilho: 0.4, tau: 0, metal: 1, cap: 1 },
  { id: 'inox', nome: 'Peça de aço inox polido', curto: 'Inox polido', cor: '#D5D9DC', forma: 'cilindro', comp: 0.06, rho: 0.2, brilho: 0.9, tau: 0, metal: 0.8, cap: 1 },
  { id: 'aluminio', nome: 'Bloco de alumínio', curto: 'Alumínio', cor: '#B9BEC2', forma: 'bloco', comp: 0.07, rho: 0.5, brilho: 0.5, tau: 0, metal: 0.45, cap: 1 },
  { id: 'pet-vazio', nome: 'Garrafa PET vazia', curto: 'Garrafa vazia', cor: '#CFE8F2', forma: 'garrafa', comp: 0.065, rho: 0.08, brilho: 0.1, tau: 0.85, metal: 0, cap: 0.15 },
  { id: 'pet-cheio', nome: 'Garrafa PET com água', curto: 'Garrafa cheia', cor: '#7FB8E0', forma: 'garrafa', comp: 0.065, rho: 0.1, brilho: 0.1, tau: 0.7, metal: 0, cap: 0.9 },
];
const PECA_POR_ID = Object.fromEntries(PECAS.map((p) => [p.id, p]));

module.exports = { SENSORES, POR_ID, PECAS, PECA_POR_ID, NOME_TIPO, FAM };
