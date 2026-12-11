'use strict';
/**
 * O kit da bancada de eletropneumática: a lista ÚNICA de componentes, com as vias pneumáticas e os bornes elétricos de
 * cada um. Tudo o mais (física, diagrama 2D, bancada 3D, guia) é gerado a partir daqui.
 *
 * Identificação no padrão ISO 1219-2:  1A = atuador do circuito 1 · 1V1 = válvula do circuito 1 · 1S1 = botão pneumático
 * 1M1 = solenoide · 1B1 = sensor · 0Z = unidade de conservação · K = relé · S = botoeira elétrica · H = sinalizador
 * Um ponto de ligação é sempre "componente:via", por exemplo  1V1:4  (via 4 da válvula 1V1)  ou  K1:A1.
 */

const PN = [];      // componentes pneumáticos
const EL = [];      // componentes elétricos
const pn = (id, tipo, nome, vias, x = {}) => PN.push(Object.assign({ id, tipo, nome, vias }, x));
const el = (id, tipo, nome, bornes, x = {}) => EL.push(Object.assign({ id, tipo, nome, bornes }, x));

// ------------------------------------------------------------------ pneumática
pn('0P', 'compressor', 'Compressor de parafuso Ingersoll Rand R5.5i com reservatório de 200 L', [], { fixo: true });
pn('0Z', 'frl', 'Lubrefil: válvula de fechamento, filtro, regulador com manômetro e lubrificador', [], { fixo: true });
pn('0D', 'distribuidor', 'Bloco distribuidor de 8 saídas com engate de fechamento automático', ['1', '2', '3', '4', '5', '6', '7', '8']);
pn('1A', 'cil_da', 'Cilindro de dupla ação Ø20 × 100 mm com êmbolo magnético (empurra a peça do magazine)', ['A', 'B'], { curso: 0.1, d: 0.02, haste: 0.008, sensores: ['1B1', '1B2'] });
pn('2A', 'cil_da', 'Cilindro de dupla ação Ø20 × 100 mm com êmbolo magnético (expulsa a peça para a rampa)', ['A', 'B'], { curso: 0.1, d: 0.02, haste: 0.008, sensores: ['2B1', '2B2'] });
pn('3A', 'cil_sa', 'Cilindro de simples ação Ø20 × 50 mm, retorno por mola (carimbo)', ['A'], { curso: 0.05, d: 0.02, haste: 0.008 });
pn('1V1', 'v52_sol', 'Válvula 5/2 vias, simples solenoide, retorno por mola', ['1', '2', '3', '4', '5'], { sol14: '1M1' });
pn('2V1', 'v52_sol2', 'Válvula 5/2 vias, duplo solenoide (memória)', ['1', '2', '3', '4', '5'], { sol14: '2M1', sol12: '2M2' });
pn('3V1', 'v32_sol', 'Válvula 3/2 vias NF, simples solenoide, retorno por mola', ['1', '2', '3'], { sol14: '3M1' });
pn('4V1', 'v52_pil', 'Válvula 5/2 vias, duplo piloto pneumático (memória)', ['1', '2', '3', '4', '5', '14', '12']);
pn('1V2', 'fluxo', 'Reguladora de fluxo unidirecional', ['1', '2'], { ajuste: 100 });
pn('1V3', 'fluxo', 'Reguladora de fluxo unidirecional', ['1', '2'], { ajuste: 100 });
pn('2V2', 'fluxo', 'Reguladora de fluxo unidirecional', ['1', '2'], { ajuste: 100 });
pn('2V3', 'fluxo', 'Reguladora de fluxo unidirecional', ['1', '2'], { ajuste: 100 });
pn('1S1', 'v32_botao', 'Válvula 3/2 vias NF acionada por botão (verde)', ['1', '2', '3']);
pn('1S2', 'v32_botao', 'Válvula 3/2 vias NF acionada por botão (vermelho)', ['1', '2', '3']);
pn('0V1', 'ou', 'Válvula alternadora (elemento OU)', ['1', '11', '2']);
pn('0V2', 'e', 'Válvula de simultaneidade (elemento E)', ['1', '11', '2']);
pn('0V3', 'escape', 'Válvula de escape rápido', ['1', '2', '3']);
pn('0P1', 'manometro', 'Manômetro avulso 0 a 10 bar', ['1']);
pn('B3', 'pressostato', 'Pressostato ajustável com contato NA (13-14)', ['1'], { ajuste: 4 });
pn('T1', 't', 'Conexão T', ['a', 'b', 'c']);
pn('T2', 't', 'Conexão T', ['a', 'b', 'c']);
pn('T3', 't', 'Conexão T', ['a', 'b', 'c']);

// ------------------------------------------------------------------ elétrica (tudo em 24 Vcc, bornes de 4 mm)
el('G1', 'fonte', 'Fonte 24 Vcc / 4,5 A', ['+', '-']);
el('CLP', 'clp', 'SIMATIC S7-1200 CPU 1212C DC/DC/DC', ['L+', 'M', '1M', 'I0', 'I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', '3L+', '3M', 'Q0', 'Q1', 'Q2', 'Q3', 'Q4', 'Q5']);
el('S0', 'emergencia', 'Botão de emergência (cogumelo com trava)', ['11', '12', '23', '24'], { contatos: [['11', '12', 'nf'], ['23', '24', 'na']], trava: true });
el('S1', 'botao', 'Botão pulsador verde', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], cor: 'verde' });
el('S2', 'botao', 'Botão pulsador vermelho', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], cor: 'vermelho' });
el('S3', 'chave', 'Chave seletora de 2 posições com trava', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], trava: true });
for (const k of ['K1', 'K2', 'K3']) el(k, 'rele', `Relé auxiliar ${k} (bobina 24 Vcc)`, ['A1', 'A2', '13', '14', '23', '24', '31', '32'], { carga: ['A1', 'A2'], contatos: [['13', '14', 'na'], ['23', '24', 'na'], ['31', '32', 'nf']], ohm: 480 });
el('KT1', 'temporizador', 'Relé de tempo KT1, retardo na energização (0,5 a 10 s)', ['A1', 'A2', '15', '16', '18'], { carga: ['A1', 'A2'], contatos: [['15', '18', 'na'], ['15', '16', 'nf']], ajuste: 2, ohm: 600 });
for (const [m, v] of [['1M1', '1V1'], ['2M1', '2V1'], ['2M2', '2V1'], ['3M1', '3V1']]) el(m, 'solenoide', `Solenoide ${m} da válvula ${v} (24 Vcc, 2,6 W)`, ['1', '2'], { carga: ['1', '2'], valvula: v, ohm: 222 });
for (const [b, c, pos] of [['1B1', '1A', 'recuado'], ['1B2', '1A', 'avançado'], ['2B1', '2A', 'recuado'], ['2B2', '2A', 'avançado']]) el(b, 'sensor', `Sensor magnético ${b} (PNP, NA): cilindro ${c} ${pos}`, ['BN', 'BU', 'BK'], { cilindro: c, pos });
el('B3', 'contato_press', 'Contato do pressostato B3', ['13', '14'], { contatos: [['13', '14', 'na']] });
el('H1', 'lampada', 'Sinaleiro verde', ['X1', 'X2'], { carga: ['X1', 'X2'], cor: 'verde', ohm: 1200 });
el('H2', 'lampada', 'Sinaleiro vermelho', ['X1', 'X2'], { carga: ['X1', 'X2'], cor: 'vermelho', ohm: 1200 });
el('H3', 'lampada', 'Sinaleiro amarelo', ['X1', 'X2'], { carga: ['X1', 'X2'], cor: 'amarelo', ohm: 1200 });
el('H4', 'sirene', 'Sinal sonoro (buzzer)', ['1', '2'], { carga: ['1', '2'], ohm: 800 });

// ------------------------------------------------------------------ armário de componentes e posições na placa
// A bancada começa limpa: Lubrefil, distribuidor, multímetro, a estação de processo e os módulos elétricos no quadro.
// O resto fica no armário e o aluno põe na placa o que for usar. Os módulos do quadro também podem ser guardados. "EST" é a estação de processo inteira (cilindros 1A, 2A e 3A com os sensores).
const ESTACAO = ['1A', '2A', '3A'];
const ARMARIO = [
  { cat: 'Processo', itens: [{ id: 'EST', nome: 'Estação de processo: magazine, carimbo e rampa, com os cilindros 1A, 2A e 3A e os sensores' }] },
  { cat: 'Válvulas direcionais', itens: ['1V1', '2V1', '3V1', '4V1', '1S1', '1S2'] },
  { cat: 'Válvulas de fluxo', itens: ['1V2', '1V3', '2V2', '2V3', '0V3'] },
  { cat: 'Elementos lógicos', itens: ['0V1', '0V2'] },
  { cat: 'Medição e acessórios', itens: ['0P1', 'B3', 'T1', 'T2', 'T3'] },
  { cat: 'Comando elétrico (quadro)', itens: [{ id: 'CLP', nome: 'CLP SIMATIC S7-1200 CPU 1212C DC/DC/DC' }, { id: 'BOT', nome: 'Botoeiras: emergência S0, botões S1 e S2 e chave S3' }, { id: 'REL', nome: 'Relés auxiliares K1, K2 e K3' }, { id: 'KT', nome: 'Relé de tempo KT1' }, { id: 'SIN', nome: 'Sinalização: sinaleiros H1, H2 e H3 e sinal sonoro H4' }] },
];
/** Módulos que ficam no quadro vertical (posição = [x, altura, 0]); os outros itens ficam deitados na placa. */
const QUADRO = ['G1', 'CLP', 'BOT', 'REL', 'KT', 'SIN'];
const DE_FABRICA = ['EST', 'CLP', 'BOT', 'REL', 'KT', 'SIN'];
const DONO_EL = { clp: 'CLP', emergencia: 'BOT', botao: 'BOT', chave: 'BOT', rele: 'REL', temporizador: 'KT', lampada: 'SIN', sirene: 'SIN' };
const MONTAVEIS = new Set(ARMARIO.flatMap((g) => g.itens.map((i) => (typeof i === 'string' ? i : i.id))));
/** Posição padrão na placa: [x, z, giro em quartos de volta]. Origem no centro da placa, x para a direita, z para a frente (m). */
const POS = { G1: [-0.63, 1.44, 0], CLP: [-0.31, 1.44, 0], BOT: [-0.58, 1.16, 0], REL: [-0.21, 1.16, 0], KT: [0.08, 1.16, 0], SIN: [0.28, 1.16, 0], '0Z': [-0.66, -0.2, 0], '0D': [-0.685, 0.0, 0], MM: [-0.67, 0.31, 0], EST: [0.36, 0.215, 0],
  '1V1': [-0.4, -0.2, 0], '2V1': [-0.22, -0.2, 0], '3V1': [-0.05, -0.2, 0], '4V1': [0.1, -0.2, 0],
  '1V2': [-0.44, -0.03, 0], '1V3': [-0.36, -0.03, 0], '2V2': [-0.27, -0.03, 0], '2V3': [-0.19, -0.03, 0], '0V3': [-0.09, -0.03, 0], '0V1': [-0.01, -0.03, 0], '0V2': [0.07, -0.03, 0],
  '1S1': [-0.435, 0.17, 0], '1S2': [-0.345, 0.17, 0], '0P1': [-0.56, 0.11, 0], B3: [-0.56, 0.27, 0], T1: [-0.24, 0.2, 0], T2: [-0.17, 0.2, 0], T3: [-0.1, 0.2, 0] };
/** De qual item do armário depende um componente (pneumático ou elétrico). null = está sempre na bancada. */
function dono(id) {
  if (ESTACAO.includes(id)) return 'EST';
  const e = EL.find((c) => c.id === id);
  if (e && e.tipo === 'solenoide') return e.valvula; if (e && e.tipo === 'sensor') return 'EST'; if (e && DONO_EL[e.tipo]) return DONO_EL[e.tipo];
  return MONTAVEIS.has(id) ? id : null;
}

const PN_ID = Object.fromEntries(PN.map((c) => [c.id, c]));
const EL_ID = Object.fromEntries(EL.map((c) => [c.id, c]));
const VIAS = new Set(); PN.forEach((c) => c.vias.forEach((v) => VIAS.add(`${c.id}:${v}`)));
const BORNES = new Set(); EL.forEach((c) => c.bornes.forEach((b) => BORNES.add(`${c.id}:${b}`)));

/** Endereços do CLP: entrada i -> borne, saída i -> borne. */
const CLP_I = Array.from({ length: 8 }, (_, i) => `CLP:I${i}`);
const CLP_Q = Array.from({ length: 6 }, (_, i) => `CLP:Q${i}`);

// ------------------------------------------------------------------ catálogo: componentes sem limite de quantidade
// O kit de fábrica (as listas acima) tem uma unidade de cada item. Além dele, o aluno pode acrescentar quantos quiser de
// qualquer tipo: cada unidade a mais ganha uma identificação nova, na sequência da ISO 1219-2 (5V1, 4A, K4, H5...).
const CATALOGO = [
  { cat: 'Atuadores', tipos: ['cil_da', 'cil_sa'] },
  { cat: 'Válvulas direcionais', tipos: ['v52_sol', 'v52_sol2', 'v32_sol', 'v52_pil', 'v32_botao'] },
  { cat: 'Válvulas de fluxo', tipos: ['fluxo', 'escape'] },
  { cat: 'Elementos lógicos', tipos: ['ou', 'e'] },
  { cat: 'Medição e acessórios', tipos: ['manometro', 'pressostato', 'silenciador', 't', 'distribuidor'] },
  { cat: 'Processo', tipos: ['EST'] },
  { cat: 'Comando elétrico: peças avulsas', tipos: ['botao_v', 'botao_r', 'chave1', 'emerg1', 'rele1', 'contator', 'KT', 'lamp_v', 'lamp_r', 'lamp_a', 'sirene1'] },
  { cat: 'Comando elétrico: módulos prontos', tipos: ['CLP', 'BOT', 'REL', 'SIN'] },
];
const TIPOS = {
  cil_da: { nome: 'Cilindro de dupla ação Ø20 × 100 mm com dois sensores magnéticos', plano: 'placa', ar: true, el: true },
  cil_sa: { nome: 'Cilindro de simples ação Ø20 × 50 mm, retorno por mola', plano: 'placa', ar: true },
  v52_sol: { nome: 'Válvula 5/2 vias, simples solenoide, retorno por mola', plano: 'placa', ar: true, el: true },
  v52_sol2: { nome: 'Válvula 5/2 vias, duplo solenoide (memória)', plano: 'placa', ar: true, el: true },
  v32_sol: { nome: 'Válvula 3/2 vias NF, simples solenoide, retorno por mola', plano: 'placa', ar: true, el: true },
  v52_pil: { nome: 'Válvula 5/2 vias, duplo piloto pneumático (memória)', plano: 'placa', ar: true },
  v32_botao: { nome: 'Válvula 3/2 vias NF acionada por botão', plano: 'placa', ar: true },
  fluxo: { nome: 'Reguladora de fluxo unidirecional', plano: 'placa', ar: true },
  escape: { nome: 'Válvula de escape rápido', plano: 'placa', ar: true },
  ou: { nome: 'Válvula alternadora (elemento OU)', plano: 'placa', ar: true },
  e: { nome: 'Válvula de simultaneidade (elemento E)', plano: 'placa', ar: true },
  manometro: { nome: 'Manômetro avulso 0 a 10 bar', plano: 'placa', ar: true },
  silenciador: { nome: 'Silenciador de escape, de bronze sinterizado, com engate rápido', plano: 'placa', ar: true },
  pressostato: { nome: 'Pressostato ajustável com contato NA', plano: 'placa', ar: true, el: true },
  t: { nome: 'Conexão T', plano: 'placa', ar: true },
  distribuidor: { nome: 'Bloco distribuidor de 8 saídas, alimentado por tubo em qualquer uma delas', plano: 'placa', ar: true },
  EST: { nome: 'Estação de processo: magazine, carimbo e rampa, com os cilindros 1A, 2A e 3A e os sensores', plano: 'placa', unico: true, ar: true, el: true },
  CLP: { nome: 'CLP SIMATIC S7-1200 CPU 1212C DC/DC/DC', plano: 'quadro', unico: true, el: true },
  BOT: { nome: 'Módulo de botoeiras: emergência, botão verde, botão vermelho e chave', plano: 'quadro', el: true },
  REL: { nome: 'Módulo com três relés auxiliares', plano: 'quadro', el: true },
  KT: { nome: 'Relé de tempo (retardo na energização)', plano: 'quadro', el: true },
  botao_v: { nome: 'Botão pulsador verde (1 NA + 1 NF)', plano: 'quadro', el: true }, botao_r: { nome: 'Botão pulsador vermelho (1 NA + 1 NF)', plano: 'quadro', el: true },
  chave1: { nome: 'Chave seletora de 2 posições (1 NA + 1 NF)', plano: 'quadro', el: true }, emerg1: { nome: 'Botão de emergência (1 NF + 1 NA)', plano: 'quadro', el: true },
  rele1: { nome: 'Relé auxiliar (bobina 24 Vcc, 2 NA + 1 NF)', plano: 'quadro', el: true },
  contator: { nome: 'Contator WEG CWB9-11-30C03 (bobina 24 Vcc, 3 polos + 1 NA + 1 NF) com bloco de contatos auxiliares frontal BFB-22 (2 NA + 2 NF)', plano: 'quadro', el: true },
  lamp_v: { nome: 'Sinaleiro verde', plano: 'quadro', el: true }, lamp_r: { nome: 'Sinaleiro vermelho', plano: 'quadro', el: true }, lamp_a: { nome: 'Sinaleiro amarelo', plano: 'quadro', el: true }, sirene1: { nome: 'Sinal sonoro (buzzer)', plano: 'quadro', el: true },
  SIN: { nome: 'Módulo de sinalização: três sinaleiros e sinal sonoro', plano: 'quadro', el: true },
};
/** Tipo de cada item de fábrica (os que já vêm no kit). */
const TIPO_FABRICA = { EST: 'EST', CLP: 'CLP', BOT: 'BOT', REL: 'REL', KT: 'KT', SIN: 'SIN', '1V1': 'v52_sol', '2V1': 'v52_sol2', '3V1': 'v32_sol', '4V1': 'v52_pil', '1S1': 'v32_botao', '1S2': 'v32_botao',
  '1V2': 'fluxo', '1V3': 'fluxo', '2V2': 'fluxo', '2V3': 'fluxo', '0V3': 'escape', '0V1': 'ou', '0V2': 'e', '0P1': 'manometro', B3: 'pressostato', T1: 't', T2: 't', T3: 't' };
/** Itens que estão sempre na bancada e não vão para o armário. */
const SEMPRE = ['0P', '0Z', '0D', 'MM', 'G1'];

/** Próxima identificação livre para mais uma unidade de um tipo. usados = conjunto com todas as identificações já tomadas. */
function novoId(tipo, usados) {
  const livre = (f, de) => { for (let k = de; k < 400; k++) { const id = f(k); if (!usados.has(id)) return id; } return null; };
  switch (tipo) {
    case 'v52_sol': case 'v52_sol2': case 'v32_sol': case 'v52_pil': return livre((n) => `${n}V1`, 5);
    case 'cil_da': case 'cil_sa': return livre((n) => `${n}A`, 4);
    case 'fluxo': return livre((k) => `${Math.floor(k / 2)}V${2 + (k % 2)}`, 6);       // 3V2, 3V3, 4V2, 4V3...
    case 'v32_botao': return livre((k) => `1S${k}`, 3);
    case 'ou': case 'e': case 'escape': return livre((k) => `0V${k}`, 4);
    case 'manometro': return livre((k) => `0P${k}`, 2);
    case 'silenciador': return livre((k) => `SL${k}`, 1);
    case 'pressostato': return livre((k) => `B${k}`, 4);
    case 't': return livre((k) => `T${k}`, 4);
    case 'distribuidor': return livre((k) => `0D${k}`, 2);
    case 'KT': return livre((k) => `KT${k}`, 2);
    case 'BOT': case 'REL': case 'SIN': { const [L, n] = tipo === 'BOT' ? ['S', 4] : tipo === 'REL' ? ['K', 3] : ['H', 4]; for (let k = 1; k < 400; k++) if (Array.from({ length: n }, (_, i) => `${L}${k + i}`).every((q) => !usados.has(q)) && !usados.has(`${tipo}-${k}`)) return `${tipo}-${k}`; return null; }   // módulo: o primeiro bloco de números livres
    case 'botao_v': case 'botao_r': case 'chave1': case 'emerg1': return livre((k) => `S${k}`, 4);
    case 'rele1': case 'contator': return livre((k) => `K${k}`, 4);
    case 'lamp_v': case 'lamp_r': case 'lamp_a': case 'sirene1': return livre((k) => `H${k}`, 5);
    default: return null;
  }
}
/** Componentes (pneumáticos e elétricos) de uma unidade a mais. Mesmo formato das listas PN e EL. */
function gerar(tipo, id) {
  const P = [], E = [], n = parseInt(id, 10), T = TIPOS[tipo];
  const p = (cid, t, nome, vias, x = {}) => P.push(Object.assign({ id: cid, tipo: t, nome, vias, extra: true }, x));
  const e = (cid, t, nome, bornes, x = {}) => E.push(Object.assign({ id: cid, tipo: t, nome, bornes, extra: true }, x));
  const sol = (m) => e(m, 'solenoide', `Solenoide ${m} da válvula ${id} (24 Vcc, 2,6 W)`, ['1', '2'], { carga: ['1', '2'], valvula: id, ohm: 222 });
  switch (tipo) {
    case 'v52_sol': p(id, tipo, T.nome, ['1', '2', '3', '4', '5'], { sol14: `${n}M1` }); sol(`${n}M1`); break;
    case 'v52_sol2': p(id, tipo, T.nome, ['1', '2', '3', '4', '5'], { sol14: `${n}M1`, sol12: `${n}M2` }); sol(`${n}M1`); sol(`${n}M2`); break;
    case 'v32_sol': p(id, tipo, T.nome, ['1', '2', '3'], { sol14: `${n}M1` }); sol(`${n}M1`); break;
    case 'v52_pil': p(id, tipo, T.nome, ['1', '2', '3', '4', '5', '14', '12']); break;
    case 'v32_botao': { const k = parseInt(id.slice(2), 10), cor = k % 2 ? 'verde' : 'vermelho'; p(id, tipo, `${T.nome} (${cor})`, ['1', '2', '3'], { cor }); break; }
    case 'fluxo': p(id, tipo, T.nome, ['1', '2'], { ajuste: 100 }); break;
    case 'escape': p(id, tipo, T.nome, ['1', '2', '3']); break;
    case 'ou': case 'e': p(id, tipo, T.nome, ['1', '11', '2']); break;
    case 'manometro': p(id, tipo, T.nome, ['1']); break;
    case 'silenciador': p(id, tipo, T.nome, ['1']); break;
    case 't': p(id, tipo, T.nome, ['a', 'b', 'c']); break;
    case 'distribuidor': p(id, tipo, 'Bloco distribuidor de 8 saídas (alimentado por tubo)', ['1', '2', '3', '4', '5', '6', '7', '8']); break;
    case 'pressostato': p(id, tipo, `${T.nome} (13-14)`, ['1'], { ajuste: 4 }); e(id, 'contato_press', `Contato do pressostato ${id}`, ['13', '14'], { contatos: [['13', '14', 'na']] }); break;
    case 'cil_da': p(id, tipo, 'Cilindro de dupla ação Ø20 × 100 mm com êmbolo magnético', ['A', 'B'], { curso: 0.1, d: 0.02, haste: 0.008, sensores: [`${n}B1`, `${n}B2`], solto: true });
      for (const [b, pos] of [[`${n}B1`, 'recuado'], [`${n}B2`, 'avançado']]) e(b, 'sensor', `Sensor magnético ${b} (PNP, NA): cilindro ${id} ${pos}`, ['BN', 'BU', 'BK'], { cilindro: id, pos }); break;
    case 'cil_sa': p(id, tipo, 'Cilindro de simples ação Ø20 × 50 mm, retorno por mola', ['A'], { curso: 0.05, d: 0.02, haste: 0.008, solto: true }); break;
    case 'BOT': { const b = id[3] === '-' ? parseInt(id.slice(4), 10) : 4 * (parseInt(id.slice(3), 10) - 1);
      e(`S${b}`, 'emergencia', 'Botão de emergência (cogumelo com trava)', ['11', '12', '23', '24'], { contatos: [['11', '12', 'nf'], ['23', '24', 'na']], trava: true });
      e(`S${b + 1}`, 'botao', 'Botão pulsador verde', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], cor: 'verde' });
      e(`S${b + 2}`, 'botao', 'Botão pulsador vermelho', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], cor: 'vermelho' });
      e(`S${b + 3}`, 'chave', 'Chave seletora de 2 posições com trava', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], trava: true }); break; }
    case 'REL': { const b = id[3] === '-' ? parseInt(id.slice(4), 10) : 3 * parseInt(id.slice(3), 10) - 2; for (let i = 0; i < 3; i++) { const r = `K${b + i}`; e(r, 'rele', `Relé auxiliar ${r} (bobina 24 Vcc)`, ['A1', 'A2', '13', '14', '23', '24', '31', '32'], { carga: ['A1', 'A2'], contatos: [['13', '14', 'na'], ['23', '24', 'na'], ['31', '32', 'nf']], ohm: 480 }); } break; }
    case 'KT': { const r = `KT${parseInt(id.slice(2), 10)}`; e(r, 'temporizador', `Relé de tempo ${r}, retardo na energização (0,5 a 10 s)`, ['A1', 'A2', '15', '16', '18'], { carga: ['A1', 'A2'], contatos: [['15', '18', 'na'], ['15', '16', 'nf']], ajuste: 2, ohm: 600 }); break; }
    case 'SIN': { const b = id[3] === '-' ? parseInt(id.slice(4), 10) : 4 * parseInt(id.slice(3), 10) - 3; [['verde', 'lampada'], ['vermelho', 'lampada'], ['amarelo', 'lampada']].forEach(([cor], i) => e(`H${b + i}`, 'lampada', `Sinaleiro ${cor}`, ['X1', 'X2'], { carga: ['X1', 'X2'], cor, ohm: 1200 }));
      e(`H${b + 3}`, 'sirene', 'Sinal sonoro (buzzer)', ['1', '2'], { carga: ['1', '2'], ohm: 800 }); break; }
    // ---- peças elétricas avulsas: uma por módulo estreito no quadro; a identificação do item é a do próprio componente
    case 'botao_v': case 'botao_r': { const cor = tipo === 'botao_v' ? 'verde' : 'vermelho'; e(id, 'botao', `Botão pulsador ${cor}`, ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], cor }); break; }
    case 'chave1': e(id, 'chave', 'Chave seletora de 2 posições com trava', ['13', '14', '21', '22'], { contatos: [['13', '14', 'na'], ['21', '22', 'nf']], trava: true }); break;
    case 'emerg1': e(id, 'emergencia', 'Botão de emergência (cogumelo com trava)', ['11', '12', '23', '24'], { contatos: [['11', '12', 'nf'], ['23', '24', 'na']], trava: true }); break;
    // Contator WEG CWB9-11-30C03: polos de força 1-2, 3-4, 5-6; auxiliares incorporados 13-14 (NA) e 21-22 (NF); bloco frontal BFB-22 com 53-54 e 83-84 (NA), 61-62 e 71-72 (NF).
    // Bobina em corrente contínua: 5,8 W em 24 V, cerca de 99 ohms (catálogo CWB, bobinas CC do CWB9 ao CWB38).
    case 'contator': e(id, 'rele', `Contator ${id}: WEG CWB9-11-30C03 com bloco auxiliar BFB-22 (bobina 24 Vcc)`, ['A1', 'A2', '1', '2', '3', '4', '5', '6', '13', '14', '21', '22', '53', '54', '61', '62', '71', '72', '83', '84'], { carga: ['A1', 'A2'], contatos: [['1', '2', 'na'], ['3', '4', 'na'], ['5', '6', 'na'], ['13', '14', 'na'], ['21', '22', 'nf'], ['53', '54', 'na'], ['61', '62', 'nf'], ['71', '72', 'nf'], ['83', '84', 'na']], ohm: 99, contator: true }); break;
    case 'rele1': e(id, 'rele', `Relé auxiliar ${id} (bobina 24 Vcc)`, ['A1', 'A2', '13', '14', '23', '24', '31', '32'], { carga: ['A1', 'A2'], contatos: [['13', '14', 'na'], ['23', '24', 'na'], ['31', '32', 'nf']], ohm: 480 }); break;
    case 'lamp_v': case 'lamp_r': case 'lamp_a': { const cor = { lamp_v: 'verde', lamp_r: 'vermelho', lamp_a: 'amarelo' }[tipo]; e(id, 'lampada', `Sinaleiro ${cor}`, ['X1', 'X2'], { carga: ['X1', 'X2'], cor, ohm: 1200 }); break; }
    case 'sirene1': e(id, 'sirene', 'Sinal sonoro (buzzer)', ['1', '2'], { carga: ['1', '2'], ohm: 800 }); break;
    default: return null;
  }
  return { pn: P, el: E };
}
/** Componentes de cada módulo elétrico de fábrica (para a tela e o 3D montarem o módulo com as identificações certas). */
const MODULOS = { BOT: ['S0', 'S1', 'S2', 'S3'], REL: ['K1', 'K2', 'K3'], KT: ['KT1'], SIN: ['H1', 'H2', 'H3', 'H4'] };

/**
 * O kit vivo: o de fábrica mais as unidades que o aluno acrescentou. extras = { identificação do item: tipo }.
 * Devolve as listas e os conjuntos que a física, o circuito elétrico e a tela usam.
 */
function montarKit(extras = {}) {
  const pn = PN.slice(), elx = EL.slice(), donoExtra = new Map(), tipoItem = Object.assign({}, TIPO_FABRICA), comps = {};
  for (const [id, c] of Object.entries(MODULOS)) comps[id] = c;
  for (const [id, tipo] of Object.entries(extras)) { const d = gerar(tipo, id); if (!d) continue; pn.push(...d.pn); elx.push(...d.el); tipoItem[id] = tipo; comps[id] = d.el.map((c) => c.id); for (const c of d.pn.concat(d.el)) donoExtra.set(c.id, id); }
  const vias = new Set(), bornes = new Set(); pn.forEach((c) => c.vias.forEach((v) => vias.add(`${c.id}:${v}`))); elx.forEach((c) => c.bornes.forEach((b) => bornes.add(`${c.id}:${b}`)));
  return { PN: pn, EL: elx, PN_ID: Object.fromEntries(pn.map((c) => [c.id, c])), EL_ID: Object.fromEntries(elx.map((c) => [c.id, c])), VIAS: vias, BORNES: bornes, tipoItem, comps,
    dono: (id) => donoExtra.get(id) || dono(id) };
}

/** Nome curto de um ponto, para mensagens: "via 4 da 1V1", "borne A1 de K1". */
function nomePonto(p, vias = VIAS) {
  const [c, v] = p.split(':');
  if (vias.has(p)) return /^0D/.test(c) ? `saída ${v} do distribuidor` : `via ${v === '11' ? '1 (segunda entrada)' : v} de ${c}`;
  if (c === 'G1') return v === '+' ? '+24 V da fonte' : '0 V da fonte';
  if (c === 'CLP') return /^I/.test(v) ? `entrada %I0.${v[1]} do CLP` : /^Q/.test(v) ? `saída %Q0.${v[1]} do CLP` : `borne ${v} do CLP`;
  return `borne ${v} de ${c}`;
}

/** Cores de cabo que o aluno pode escolher (cabos de segurança de 4 mm). Sem cor escolhida, vale a automática: vermelho no +24 V, azul no 0 V, preto no resto. */
const CORES_CABO = { vermelho: ['Vermelho', '#c9261c'], azul: ['Azul', '#1b55a8'], preto: ['Preto', '#17181a'], verde: ['Verde', '#1f8a3a'], amarelo: ['Amarelo', '#e0b400'], laranja: ['Laranja', '#e8791c'], marrom: ['Marrom', '#6b4226'], cinza: ['Cinza', '#8a8f94'], branco: ['Branco', '#ecece6'], violeta: ['Violeta', '#7a3fa0'] };
module.exports = { CORES_CABO, PN, EL, PN_ID, EL_ID, VIAS, BORNES, CLP_I, CLP_Q, nomePonto, ARMARIO, MONTAVEIS, POS, ESTACAO, QUADRO, DE_FABRICA, dono, CATALOGO, TIPOS, TIPO_FABRICA, SEMPRE, MODULOS, novoId, gerar, montarKit };
