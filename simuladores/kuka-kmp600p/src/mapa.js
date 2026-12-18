'use strict';
// Layout da fábrica (mapa de códigos QR do KUKA.AMR Fleet), em METROS. x cresce para leste, y para sul.
// Uma fonte de verdade: o núcleo, a tela 3D, o Fleet e o guia leem daqui.
//  - Código do nó no Fleet:  M001-A001-<n>   (mapa-andar-número, como nos exemplos do manual do Fleet, cap. 7)
//  - Código QR de piso:      <X mm>AA<Y mm>  (manual da KMP 600P, 5.7: coordenada X + duas letras + coordenada Y)

const MAPA_CODIGO = 'M001', ANDAR = 'A001';
const SALA = { x0: 0, y0: 0, x1: 26, y1: 16, divisoria: 19, portaY0: 6.9, portaY1: 9.1 };

// tipo: 'via' (corredor) · 'espera' (parada antes de um dispositivo) · 'vaga' (rack) · 'carga' (carregador) · 'standby'
const NOS = [
  { n: 1,  x: 5,    y: 8,    tipo: 'via' },
  { n: 2,  x: 9.5,  y: 8,    tipo: 'via' },
  { n: 3,  x: 12.4, y: 8,    tipo: 'via' },
  { n: 4,  x: 16.4, y: 8,    tipo: 'via' },
  { n: 5,  x: 17.8, y: 8,    tipo: 'espera', nome: 'Espera da porta (produção)' },
  { n: 6,  x: 20.4, y: 8,    tipo: 'espera', nome: 'Espera da porta (expedição)' },
  { n: 7,  x: 22.8, y: 8,    tipo: 'via' },
  { n: 8,  x: 5,    y: 12,   tipo: 'via' },
  { n: 9,  x: 5,    y: 14.2, tipo: 'standby', nome: 'Espera (standby)', ext: 'PK1' },
  { n: 10, x: 2.9,  y: 12,   tipo: 'carga', nome: 'Estação de carregamento', ext: 'CH1' },
  { n: 11, x: 3,    y: 3.6,  tipo: 'via' },
  { n: 12, x: 4.6,  y: 3.6,  tipo: 'via' },
  { n: 13, x: 6.2,  y: 3.6,  tipo: 'via' },
  { n: 14, x: 7.8,  y: 3.6,  tipo: 'via' },
  { n: 15, x: 9.5,  y: 3.6,  tipo: 'via' },
  { n: 16, x: 12.4, y: 5.7,  tipo: 'espera', nome: 'Espera da linha' },
  { n: 17, x: 16.4, y: 6.7,  tipo: 'espera', nome: 'Espera da célula' },
  { n: 18, x: 12.4, y: 10.5, tipo: 'espera', nome: 'Espera da injetora' },
  { n: 21, x: 3,    y: 1.7,  tipo: 'vaga', ext: 'SM1', nome: 'Supermercado · kits 1' },
  { n: 22, x: 4.6,  y: 1.7,  tipo: 'vaga', ext: 'SM2', nome: 'Supermercado · kits 2' },
  { n: 23, x: 6.2,  y: 1.7,  tipo: 'vaga', ext: 'SM3', nome: 'Supermercado · peças 1' },
  { n: 24, x: 7.8,  y: 1.7,  tipo: 'vaga', ext: 'SM4', nome: 'Supermercado · peças 2' },
  { n: 25, x: 12.4, y: 3.75, tipo: 'vaga', ext: 'LM1', nome: 'Linha de montagem' },
  { n: 26, x: 16.4, y: 4.0,  tipo: 'vaga', ext: 'CEL1', nome: 'Célula robotizada' },
  { n: 27, x: 12.4, y: 12.8, tipo: 'vaga', ext: 'INJ1', nome: 'Injetora' },
  { n: 28, x: 22.8, y: 5.4,  tipo: 'vaga', ext: 'EXP1', nome: 'Expedição 1' },
  { n: 29, x: 22.8, y: 10.6, tipo: 'vaga', ext: 'EXP2', nome: 'Expedição 2' },
];

// Arestas. doca: entra de frente no nó "vaga" e sai de ré (não dá para girar embaixo do rack: o diâmetro de rotação da
// KMP é 1120 mm e o vão entre as pernas de um rack de 1000 mm é 900 mm). docaRe: entra de ré (a porta de carregamento
// fica na traseira da KMP). disp: dispositivo que o Fleet consulta antes de entrar no trecho (pede → libera).
const ARESTAS = [
  [1, 2], [2, 3], [3, 4], [4, 5], [5, 6, { disp: 'PORTA' }], [6, 7],
  [1, 8], [8, 9], [8, 10, { docaRe: true }],
  [11, 12], [12, 13], [13, 14], [14, 15], [15, 2],
  [11, 21, { doca: true }], [12, 22, { doca: true }], [13, 23, { doca: true }], [14, 24, { doca: true }],
  [3, 16], [16, 25, { doca: true, disp: 'LINHA' }],
  [4, 17], [17, 26, { doca: true, disp: 'CELULA' }],
  [3, 18], [18, 27, { doca: true, disp: 'INJETORA' }],
  [7, 28, { doca: true }], [7, 29, { doca: true }],
];

// Áreas do Fleet (NODE_AREA): o Fleet escolhe o nó dentro da área conforme a ação (vaga livre ou rack cheio/vazio)
const AREAS = [
  { codigo: 'SM-KIT',  nome: 'Supermercado de kits',   nos: [21, 22] },
  { codigo: 'SM-PECA', nome: 'Supermercado de peças',  nos: [23, 24] },
  { codigo: 'EXP',     nome: 'Expedição',              nos: [28, 29] },
];

// Modelos de contêiner (rack). O manual da KMP certifica o campo de proteção para rack de 1000 x 1000 mm com pernas de 50 x 50 mm.
const MODELOS = {
  10001: { nome: 'Rack de prateleiras (kits)',     tara: 45, cargaCheia: 240 },
  10002: { nome: 'Contentor aramado (produto)',    tara: 60, cargaCheia: 320 },
  10003: { nome: 'Carro-bandeja (peças)',          tara: 50, cargaCheia: 180 },
};

// Racks no início (código = código QR do rack, lido pela câmera voltada para cima)
const RACKS_INICIAIS = [
  { codigo: '100001', modelo: 10001, no: 25, nivel: 0.62 },
  { codigo: '100002', modelo: 10001, no: 21, nivel: 1 },
  { codigo: '100003', modelo: 10002, no: 27, nivel: 0.35 },
  { codigo: '100004', modelo: 10002, no: 28, nivel: 0 },
  { codigo: '100005', modelo: 10003, no: 26, nivel: 0.5 },
  { codigo: '100006', modelo: 10003, no: 23, nivel: 1 },
];

// Fluxos de trabalho (workflows) prontos. passos = missionData do Fleet (submitMission, RACK_MOVE).
const WORKFLOWS = [
  { codigo: 'W01', nome: 'Abastecer a linha de montagem', gatilho: 'Chama_Linha', container: 10001, passos: [
    { position: 'LM1', type: 'NODE_POINT', actionType: 'UP_CONTAINER' },
    { position: 'SM-KIT', type: 'NODE_AREA', actionType: 'DOWN_CONTAINER' },
    { position: 'SM-KIT', type: 'NODE_AREA', actionType: 'UP_CONTAINER', quer: 'cheio' },
    { position: 'LM1', type: 'NODE_POINT', actionType: 'DOWN_CONTAINER' },
  ] },
  { codigo: 'W02', nome: 'Retirar o produto da injetora', gatilho: 'Chama_Injetora', container: 10002, passos: [
    { position: 'INJ1', type: 'NODE_POINT', actionType: 'UP_CONTAINER' },
    { position: 'EXP', type: 'NODE_AREA', actionType: 'DOWN_CONTAINER' },
    { position: 'EXP', type: 'NODE_AREA', actionType: 'UP_CONTAINER', quer: 'vazio' },
    { position: 'INJ1', type: 'NODE_POINT', actionType: 'DOWN_CONTAINER' },
  ] },
  { codigo: 'W03', nome: 'Abastecer a célula robotizada', gatilho: 'Chama_Celula', container: 10003, passos: [
    { position: 'CEL1', type: 'NODE_POINT', actionType: 'UP_CONTAINER' },
    { position: 'SM-PECA', type: 'NODE_AREA', actionType: 'DOWN_CONTAINER' },
    { position: 'SM-PECA', type: 'NODE_AREA', actionType: 'UP_CONTAINER', quer: 'cheio' },
    { position: 'CEL1', type: 'NODE_POINT', actionType: 'DOWN_CONTAINER' },
  ] },
];

// Códigos QR de piso entre os nós (a KMP lê um a cada ~1,2 m para corrigir a trajetória): só para a navegação/posicionamento
function qrIntermediarios() {
  const lista = [];
  for (const [a, b] of ARESTAS) {
    const A = no(a), B = no(b), d = Math.hypot(B.x - A.x, B.y - A.y), k = Math.round(d / 1.2);
    for (let i = 1; i < k; i++) lista.push({ x: +(A.x + (B.x - A.x) * i / k).toFixed(3), y: +(A.y + (B.y - A.y) * i / k).toFixed(3), a, b });
  }
  return lista;
}

const porN = new Map(NOS.map((x) => [x.n, x]));
function no(n) { return porN.get(n); }
const codigoNo = (n) => `${MAPA_CODIGO}-${ANDAR}-${n}`;
const codigoQR = (p) => `${Math.round(p.x * 1000)}AA${Math.round(p.y * 1000)}`;
// aceita "M001-A001-25", "25", 25, código externo ("LM1") ou código QR
function acharNo(ref) {
  if (ref == null) return null;
  const s = String(ref).trim();
  const m = s.match(/^M\d+-A\d+-(\d+)$/i); if (m) return no(+m[1]) || null;
  if (/^\d+$/.test(s)) return no(+s) || null;
  return NOS.find((x) => (x.ext && x.ext.toUpperCase() === s.toUpperCase()) || codigoQR(x) === s.toUpperCase()) || null;
}
const acharArea = (ref) => AREAS.find((a) => a.codigo.toUpperCase() === String(ref).trim().toUpperCase()) || null;

// grafo: vizinhos[n] = [{ n, d, opt }]
const vizinhos = new Map(NOS.map((x) => [x.n, []]));
for (const [a, b, opt = {}] of ARESTAS) {
  const d = Math.hypot(no(b).x - no(a).x, no(b).y - no(a).y);
  vizinhos.get(a).push({ n: b, d, opt }); vizinhos.get(b).push({ n: a, d, opt });
}
function aresta(a, b) { const v = vizinhos.get(a).find((e) => e.n === b); return v ? v.opt : null; }

// menor caminho (Dijkstra). Vagas e carregador são pontas: só entram no caminho como origem ou destino.
function rota(de, para, bloqueados = new Set()) {
  if (de === para) return [de];
  const dist = new Map([[de, 0]]), ant = new Map(), abertos = new Set([de]);
  while (abertos.size) {
    let u = null; for (const k of abertos) if (u === null || dist.get(k) < dist.get(u)) u = k;
    abertos.delete(u);
    if (u === para) break;
    for (const e of vizinhos.get(u)) {
      const t = no(e.n).tipo;
      if ((t === 'vaga' || t === 'carga') && e.n !== para) continue;
      if (bloqueados.has(e.n)) continue;
      const nd = dist.get(u) + e.d;
      if (!dist.has(e.n) || nd < dist.get(e.n)) { dist.set(e.n, nd); ant.set(e.n, u); abertos.add(e.n); }
    }
  }
  if (!ant.has(para)) return null;
  const cam = [para]; while (cam[0] !== de) cam.unshift(ant.get(cam[0]));
  return cam;
}

function paraTela() {
  return { mapa: MAPA_CODIGO, andar: ANDAR, sala: SALA, areas: AREAS, modelos: MODELOS, workflows: WORKFLOWS,
    nos: NOS.map((x) => Object.assign({}, x, { codigo: codigoNo(x.n), qr: codigoQR(x) })),
    arestas: ARESTAS.map(([a, b, o]) => ({ a, b, opt: o || {} })), qr: qrIntermediarios().map((q) => Object.assign(q, { qr: codigoQR(q) })) };
}

module.exports = { MAPA_CODIGO, ANDAR, SALA, NOS, ARESTAS, AREAS, MODELOS, RACKS_INICIAIS, WORKFLOWS, no, codigoNo, codigoQR, acharNo, acharArea, vizinhos, aresta, rota, qrIntermediarios, paraTela };
