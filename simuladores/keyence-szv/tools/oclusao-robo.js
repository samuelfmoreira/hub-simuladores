'use strict';
/**
 * Calcula a "oclusão de ambiente" do modelo do robô e grava public/modelos/robo-oclusao.bin.
 *
 * O que é: em um objeto de verdade, os cantos, rebaixos e furos recebem menos luz difusa do que as faces abertas.
 * É isso que dá volume a uma peça pintada de uma cor só. Aqui a conta é feita uma vez, fora da tela: para cada
 * vértice saem raios para o lado de fora e mede-se quantos batem em outra parte do MESMO elo a menos de 30 cm.
 * O resultado (1 byte por vértice, 255 = aberto, 0 = todo tapado) escurece a tinta na tela, sem custo para o PC.
 * Como cada elo é rígido, a conta vale para qualquer pose do robô.
 *
 * Uso (só Node, sem instalar nada), depois de rodar tools/converter-robo.py ou de trocar o modelo:
 *     node tools/oclusao-robo.js
 * Sem o arquivo, o simulador funciona igual: o robô só fica com a pintura "chapada".
 */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'public', 'modelos');
const info = JSON.parse(fs.readFileSync(path.join(DIR, 'robo.json'), 'utf8'));
const bin = fs.readFileSync(path.join(DIR, 'robo.bin'));
const ab = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);

const RAIOS = 96, ALCANCE = 0.30, AFASTA = 0.0012;

// ---- malhas por elo (todas as peças de um elo estão no mesmo referencial)
const elos = {};
for (const q of info.pecas) {
  const pos = new Float32Array(ab.slice(q.o, q.o + q.v * 12)), nor = new Int8Array(ab.slice(q.o + q.v * 12, q.o + q.v * 15)), idx = new Uint32Array(ab.slice(q.o + q.v * 15, q.o + q.v * 15 + q.i * 4));
  (elos[q.elo] = elos[q.elo] || []).push({ q, pos, nor, idx });
}

// ---- árvore de caixas (BVH) simples sobre os triângulos de um elo
function arvore(tris) {                       // tris: Float32Array com 9 números por triângulo
  const n = tris.length / 9, ordem = new Uint32Array(n), cen = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ordem[i] = i; for (let k = 0; k < 3; k++) cen[i * 3 + k] = (tris[i * 9 + k] + tris[i * 9 + 3 + k] + tris[i * 9 + 6 + k]) / 3; }
  const nos = [];
  (function monta(ini, fim) {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let j = ini; j < fim; j++) { const t = ordem[j] * 9; for (let v = 0; v < 9; v++) { const k = v % 3, x = tris[t + v]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; } }
    const no = { mn, mx, ini, fim, e: -1, d: -1 }, id = nos.length; nos.push(no);
    if (fim - ini > 6) {
      const eixo = mx[0] - mn[0] > mx[1] - mn[1] ? (mx[0] - mn[0] > mx[2] - mn[2] ? 0 : 2) : (mx[1] - mn[1] > mx[2] - mn[2] ? 1 : 2);
      const parte = Array.from(ordem.subarray(ini, fim)).sort((a, b) => cen[a * 3 + eixo] - cen[b * 3 + eixo]); ordem.set(parte, ini);
      const meio = (ini + fim) >> 1; no.e = monta(ini, meio); no.d = monta(meio, fim);
    }
    return id;
  })(0, n);
  return { nos, ordem, tris };
}
// distância ao primeiro triângulo atingido (ou Infinity), contando as duas faces
function raio(A, ox, oy, oz, dx, dy, dz, tmax) {
  const { nos, ordem, tris } = A, pilha = [0]; let melhor = tmax;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  while (pilha.length) {
    const no = nos[pilha.pop()];
    let t0 = (no.mn[0] - ox) * ix, t1 = (no.mx[0] - ox) * ix; if (t0 > t1) { const s = t0; t0 = t1; t1 = s; }
    let a = (no.mn[1] - oy) * iy, b = (no.mx[1] - oy) * iy; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b;
    a = (no.mn[2] - oz) * iz; b = (no.mx[2] - oz) * iz; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b;
    if (t1 < 0 || t0 > t1 || t0 > melhor) continue;
    if (no.e >= 0) { pilha.push(no.e, no.d); continue; }
    for (let j = no.ini; j < no.fim; j++) {
      const t = ordem[j] * 9, ax = tris[t], ay = tris[t + 1], az = tris[t + 2];
      const e1x = tris[t + 3] - ax, e1y = tris[t + 4] - ay, e1z = tris[t + 5] - az, e2x = tris[t + 6] - ax, e2y = tris[t + 7] - ay, e2z = tris[t + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-12 && det < 1e-12) continue;
      const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
      const d = (e2x * qx + e2y * qy + e2z * qz) * inv; if (d > 1e-6 && d < melhor) melhor = d;
    }
  }
  return melhor < tmax ? melhor : Infinity;
}

// ---- direções: hemisfério com peso de cosseno (sequência de Hammersley, sempre a mesma: resultado reprodutível)
const DIRS = [];
for (let i = 0; i < RAIOS; i++) {
  let b = 0, f = 0.5, k = i; while (k) { if (k & 1) b += f; k >>= 1; f *= 0.5; }
  const u = (i + 0.5) / RAIOS, r = Math.sqrt(u), fi = 2 * Math.PI * b; DIRS.push([r * Math.cos(fi), r * Math.sin(fi), Math.sqrt(1 - u)]);
}

const total = info.pecas.reduce((s, q) => s + q.v, 0), saida = new Uint8Array(total), ondeFica = new Map(); let k0 = 0;
for (const q of info.pecas) { ondeFica.set(q, k0); k0 += q.v; }
const t0 = Date.now();
for (const [nome, pecas] of Object.entries(elos)) {
  let nt = 0; for (const p of pecas) nt += p.idx.length / 3;
  const tris = new Float32Array(nt * 9); let o = 0;
  for (const p of pecas) for (let i = 0; i < p.idx.length; i++) { const v = p.idx[i] * 3; tris[o++] = p.pos[v]; tris[o++] = p.pos[v + 1]; tris[o++] = p.pos[v + 2]; }
  const A = arvore(tris);
  for (const p of pecas) {
    const base = ondeFica.get(p.q); let soma = 0;
    for (let v = 0; v < p.q.v; v++) {
      let nx = p.nor[v * 3], ny = p.nor[v * 3 + 1], nz = p.nor[v * 3 + 2]; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      // base ortonormal em volta da normal, girada de um ângulo que muda de vértice para vértice (evita padrões)
      let tx = Math.abs(nx) < 0.9 ? 1 : 0, ty = Math.abs(nx) < 0.9 ? 0 : 1, tz = 0; const dn = tx * nx + ty * ny + tz * nz; tx -= dn * nx; ty -= dn * ny; tz -= dn * nz; const lt = Math.hypot(tx, ty, tz); tx /= lt; ty /= lt; tz /= lt;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, giro = ((v * 2654435761) >>> 0) / 4294967296 * 2 * Math.PI, cg = Math.cos(giro), sg = Math.sin(giro);
      const ox = p.pos[v * 3] + nx * AFASTA, oy = p.pos[v * 3 + 1] + ny * AFASTA, oz = p.pos[v * 3 + 2] + nz * AFASTA; let tapado = 0;
      for (const d of DIRS) {
        const a = d[0] * cg - d[1] * sg, b = d[0] * sg + d[1] * cg, dx = a * tx + b * bx + d[2] * nx, dy = a * ty + b * by + d[2] * ny, dz = a * tz + b * bz + d[2] * nz;
        const dist = raio(A, ox, oy, oz, dx || 1e-9, dy || 1e-9, dz || 1e-9, ALCANCE);
        if (dist !== Infinity) tapado += 1 - dist / ALCANCE;                    // o que tapa de perto pesa mais
      }
      const ao = 1 - tapado / RAIOS; saida[base + v] = Math.round(255 * Math.max(0, Math.min(1, ao))); soma += ao;
    }
    console.log(`${nome.padEnd(4)} ${p.q.peca.padEnd(15)} ${String(p.q.v).padStart(6)} vértices  média ${(soma / p.q.v).toFixed(2)}`);
  }
}
fs.writeFileSync(path.join(DIR, 'robo-oclusao.bin'), saida);
console.log(`gravado public/modelos/robo-oclusao.bin (${total} bytes) em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
