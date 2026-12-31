// GP25 em pose zero, um pedaço por elo (parte), com a garra dupla capturada da célula
import fs from 'fs'; import { simplifica } from './lib.mjs';
const b = fs.readFileSync('kmp/public/modelos/gp25.bin'), n = b.readUInt32LE(0), cab = JSON.parse(b.subarray(4, 4 + n)), ini = 4 + n, ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
export const JUNTAS = [[0, 505], [150, 0], [0, 760], [795, 200], [0, 0], [0, 0]], NOMES = ['base', 's', 'l', 'u', 'r', 'b', 't'];
export function robo() { const mats = [], malhas = [], mk = new Map(); let ox = 0, oz = 0; const org = { base: [0, 0, 0] }; NOMES.slice(1).forEach((nm, i) => { ox += JUNTAS[i][0]; oz += JUNTAS[i][1]; org[nm] = [ox / 1000, oz / 1000, 0]; });
  for (const e of cab.elos) { if (!NOMES.includes(e.nome)) continue; for (const g of e.grupos) { const q = new Int16Array(ab, ini + g.oPos, g.nv * 3), nq = new Int8Array(ab, ini + g.oNor, g.nv * 3), I = g.idx === 'u16' ? new Uint16Array(ab, ini + g.oIdx, g.ni) : new Uint32Array(ab, ini + g.oIdx, g.ni), pos = new Float32Array(g.nv * 3), nor = new Float32Array(g.nv * 3), O = org[e.nome];
      for (let i = 0; i < g.nv; i++) { const v = [0, 1, 2].map((d) => (q[i * 3 + d] + 32768) / 65535 * g.tam[d] + g.min[d]).map((x) => x / 1000); pos.set([v[0] + O[0], v[2] + O[1], -v[1]], i * 3); nor.set([nq[i * 3] / 127, nq[i * 3 + 2] / 127, -nq[i * 3 + 1] / 127], i * 3); }
      const k = JSON.stringify(g.cor); if (!mk.has(k)) { mk.set(k, mats.length); const c = g.cor, l = (c[0] + c[1] + c[2]) / 3, az = c[2] > c[0] + 0.1; mats.push({ cor: az ? [0.012, 0.09, 0.42] : l > 0.5 ? [0.55, 0.57, 0.58] : l > 0.15 ? [0.12, 0.125, 0.13] : [0.02, 0.021, 0.023], met: az ? 0 : l > 0.5 ? 0.7 : 0.1, rug: az ? 0.3 : 0.45, em: [0, 0, 0], op: 1, map: -1, lado: 0, corte: 0, orig: c }); }
      const s = simplifica({ pos, nor, uv: null, ix: Uint32Array.from(I), nv: g.nv, ni: g.ni, m: mk.get(k) }, 0.0025, false); s.parte = e.nome; malhas.push(s); } }
  return { malhas, mats, org }; }
if (process.argv[1].endsWith('robo.mjs')) { const r = robo(); console.log(r.malhas.length, r.malhas.reduce((a, m) => a + m.ni / 3, 0), JSON.stringify(r.mats.map((m) => m.orig)), JSON.stringify(r.org)); }
