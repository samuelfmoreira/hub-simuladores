/**
 * Categorias da tela Dispositivos: os cartões aparecem agrupados por área.
 *
 * A categoria de cada simulador sai, nesta ordem, de:
 *   1. o campo "categoria" da ficha (simulador.json), se for um id da lista abaixo;
 *   2. a tabela POR_SIMULADOR (decidida no HUB, então não se perde quando o simulador é atualizado);
 *   3. o tipo e o nome do equipamento (para um simulador novo que ainda não está na tabela);
 *   4. "outros".
 * A ordem das seções na tela é a ordem da lista CATEGORIAS.
 */
'use strict';

const CATEGORIAS = [
  { id: 'processos-3d', nome: 'Processos em 3D', descricao: 'Plantas e células completas para programar o CLP' },
  { id: 'robos', nome: 'Robôs industriais', descricao: 'Robôs de 6 eixos, colaborativo, SCARA e móvel' },
  { id: 'acionamentos', nome: 'Acionamentos', descricao: 'Inversores, servos e soft-starters' },
  { id: 'visao-seguranca', nome: 'Sistema de Visão e segurança', descricao: 'Câmeras de inspeção e scanner laser de segurança' },
  { id: 'instrumentacao', nome: 'Instrumentação e comandos', descricao: 'Sensores, transmissores 4–20 mA, válvula de controle e E/S remotas' },
  { id: 'pneumatica', nome: 'Pneumática', descricao: 'Eletropneumática com CLP' },
  { id: 'hidraulica', nome: 'Hidráulica', descricao: 'Hidráulica industrial e comandos elétricos' },
  { id: 'outros', nome: 'Outros', descricao: '' },
];

const POR_SIMULADOR = {
  'processo-visao-3d': 'processos-3d',
  'celula-robo-visao': 'processos-3d',
  'estacao-bombeamento-tq01': 'processos-3d',
  'sp02-incendio': 'processos-3d',
  'ur5e': 'robos',
  'kuka-kr-agilus': 'robos',
  'yaskawa-gp25-solda': 'robos',
  'kuka-kmp600p': 'robos',
  'omron-i4l': 'robos',
  'cfw500': 'acionamentos',
  'bancada-cfw500': 'acionamentos',
  'sca06': 'acionamentos',
  'bancada-ssw05': 'acionamentos',
  'keyence-cvx400': 'visao-seguranca',
  'keyence-cvx480': 'visao-seguranca',
  'keyence-szv': 'visao-seguranca',
  'bancada-sensores': 'instrumentacao',
  'smar-4a20': 'instrumentacao',
  'valvula-controle': 'instrumentacao',
  'sensor-nivel-ultrassonico': 'instrumentacao',
  'sensor-temperatura-tr66': 'instrumentacao',
  'tben-l-sim': 'instrumentacao',
  'bancada-eletropneumatica': 'pneumatica',
  'unidade-hidraulica': 'hidraulica',
};

// para um simulador que ainda não está na tabela: palavras do tipo e do nome
const REGRAS = [
  [/hidraul/, 'hidraulica'],
  [/pneumat/, 'pneumatica'],
  [/robo|cobot|scara|amr\b/, 'robos'],
  [/inversor|servo|soft.?starter|drive|acionamento/, 'acionamentos'],
  [/visao|camera|cv.?x|scanner .*seguranca|seguranca/, 'visao-seguranca'],
  [/sensor|transmissor|instrument|4.?20 ?ma|io-link|remot/, 'instrumentacao'],
  [/processo|planta|celula|estacao|3d/, 'processos-3d'],
];

const IDS = new Set(CATEGORIAS.map((c) => c.id));
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function categoriaDe(f) {
  if (f.categoria && IDS.has(f.categoria)) return f.categoria;
  if (POR_SIMULADOR[f.id]) return POR_SIMULADOR[f.id];
  const t = semAcento(`${f.tipo} ${f.nome}`);
  const r = REGRAS.find(([re]) => re.test(t));
  return r ? r[1] : 'outros';
}

module.exports = { CATEGORIAS, POR_SIMULADOR, categoriaDe };
