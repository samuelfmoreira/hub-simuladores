// Gera public/assets/motor-inducao.glb a partir do JSON de malhas lido do STEP (ler-step.js, occt-import-js).
// Saída: metros, eixo do motor em X (ponta do eixo em +X), "para cima" em Y. Nós: fixo, rotor, interno, rotor_interno.
// Uso: node 2-step-para-glb.js motor.json saida.glb   (ver LEIA.md)
const fs = require('fs');
const pecas = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const MAT = {
  ferro: { nome: 'ferro fundido pintado', met: 0.25, rug: 0.48 }, usinado: { nome: 'aço usinado', met: 0.95, rug: 0.28 }, zincado: { nome: 'aço zincado', met: 0.9, rug: 0.38 },
  ventilador: { nome: 'plástico do ventilador', met: 0, rug: 0.6 }, chapa: { nome: 'chapa pintada preta', met: 0.35, rug: 0.5 }, borracha: { nome: 'borracha', met: 0, rug: 0.85 },
  poliamida: { nome: 'poliamida', met: 0, rug: 0.55 }, placa: { nome: 'alumínio da placa', met: 0.9, rug: 0.35 },
  silicio: { nome: 'chapa de aço-silício', met: 0.55, rug: 0.55 }, cobre: { nome: 'cobre esmaltado', met: 0.85, rug: 0.38 }, aluminio: { nome: 'alumínio da gaiola', met: 0.9, rug: 0.35 },
  rolamento: { nome: 'aço do rolamento', met: 0.95, rug: 0.22 }, baquelite: { nome: 'placa de bornes', met: 0, rug: 0.6 }, latao: { nome: 'latão', met: 0.9, rug: 0.3 },
};
// índice da peça no STEP (ordem dos produtos 01 a 28, com as repetições) → [nó, material]
const P = {}; const poe = (lista, no, m) => lista.forEach((i) => { P[i] = [no, m]; });
poe([0, 9, 13, 29, 39], 'fixo', 'ferro'); poe([14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 28, 30, 31, 32, 33, 40, 41, 42, 43], 'fixo', 'zincado'); poe([22], 'fixo', 'chapa'); poe([27, 38], 'fixo', 'borracha'); poe([44], 'fixo', 'poliamida'); poe([45], 'fixo', 'placa');
poe([5, 6], 'rotor', 'usinado'); poe([10], 'rotor', 'ventilador'); poe([11], 'rotor', 'zincado');
poe([1], 'interno', 'silicio'); poe([2], 'interno', 'cobre'); poe([7, 8], 'interno', 'rolamento'); poe([12], 'interno', 'zincado'); poe([34], 'interno', 'baquelite'); poe([35, 36, 37], 'interno', 'latao');
poe([3], 'rotor_interno', 'aluminio'); poe([4], 'rotor_interno', 'silicio');
if (pecas.length !== 46 || Object.keys(P).length !== 46) throw new Error(`o STEP mudou: ${pecas.length} peças (esperava 46). Reveja a tabela P.`);
// junta as peças por nó + material (a cor vem do STEP; é a mesma dentro de cada material, menos nos parafusos, que ficam com a do material)
const grupos = new Map();
for (const p of pecas) { const [no, m] = P[p.i]; const k = no + '|' + m; if (!grupos.has(k)) grupos.set(k, { no, m, cor: p.cor, pos: [], nor: [], idx: [] }); const g = grupos.get(k); const base = g.pos.length / 3;
  for (let i = 0; i < p.pos.length; i += 3) { g.pos.push(p.pos[i] / 1000, p.pos[i + 2] / 1000, -p.pos[i + 1] / 1000); g.nor.push(p.nor[i], p.nor[i + 2], -p.nor[i + 1]); }
  for (const i of p.idx) g.idx.push(base + i); }
const bufs = []; let off = 0; const views = [], accs = [], meshes = [], mats = [], nodes = [], filhos = { fixo: [], rotor: [], interno: [], rotor_interno: [] };
const poeBuf = (ta, target) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); bufs.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
let tri = 0;
for (const g of grupos.values()) {
  const pos = new Float32Array(g.pos), nor = new Float32Array(g.nor), idx = new Uint32Array(g.idx); tri += idx.length / 3;
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i + a]); mx[a] = Math.max(mx[a], pos[i + a]); }
  const vp = poeBuf(pos, 34962), vn = poeBuf(nor, 34962), vi = poeBuf(idx, 34963);
  accs.push({ bufferView: vp, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: mn, max: mx }, { bufferView: vn, componentType: 5126, count: nor.length / 3, type: 'VEC3' }, { bufferView: vi, componentType: 5125, count: idx.length, type: 'SCALAR' });
  const M = MAT[g.m]; mats.push({ name: M.nome, pbrMetallicRoughness: { baseColorFactor: [...g.cor.map((v) => +v.toFixed(3)), 1], metallicFactor: M.met, roughnessFactor: M.rug } });
  meshes.push({ name: `${g.no}-${M.nome}`, primitives: [{ attributes: { POSITION: accs.length - 3, NORMAL: accs.length - 2 }, indices: accs.length - 1, material: mats.length - 1 }] });
  nodes.push({ name: `${g.no}-${M.nome}`, mesh: meshes.length - 1 }); filhos[g.no].push(nodes.length - 1);
}
const raiz = []; for (const [nome, f] of Object.entries(filhos)) { nodes.push({ name: nome, children: f }); raiz.push(nodes.length - 1); }
const json = { asset: { version: '2.0', generator: 'step-para-glb.js (occt-import-js)' }, scene: 0, scenes: [{ name: 'motor de indução de gaiola', nodes: raiz }], nodes, meshes, materials: mats, accessors: accs, bufferViews: views, buffers: [{ byteLength: off }] };
let jb = Buffer.from(JSON.stringify(json), 'utf8'); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]); const bin = Buffer.concat(bufs);
const cab = Buffer.alloc(12); cab.writeUInt32LE(0x46546C67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(12 + 8 + jb.length + 8 + bin.length, 8);
const cj = Buffer.alloc(8); cj.writeUInt32LE(jb.length, 0); cj.writeUInt32LE(0x4E4F534A, 4); const cb = Buffer.alloc(8); cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004E4942, 4);
fs.writeFileSync(process.argv[3], Buffer.concat([cab, cj, jb, cb, bin]));
console.log(`${process.argv[3]}: ${tri} triângulos, ${grupos.size} malhas, ${(12 + 16 + jb.length + bin.length) >> 10} KB`); for (const [n, f] of Object.entries(filhos)) console.log(' ', n, f.map((i) => nodes[i].name.split('-')[1]).join(', '));
