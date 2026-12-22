// Lê o STEP com o OpenCascade (occt-import-js) e grava um JSON com as malhas por peça (mm), para o gerador de GLB.
const fs = require('fs'); const occt = require('occt-import-js');
(async () => {
  const o = await occt(); const buf = fs.readFileSync(process.argv[2]);
  const r = o.ReadStepFile(new Uint8Array(buf), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: Number(process.argv[4]) || 0.25, angularDeflection: Number(process.argv[5]) || 0.35 });
  if (!r.success) throw new Error('falha ao ler o STEP');
  const nomes = {}; const anda = (n, pai) => { for (const i of n.meshes || []) nomes[i] = (n.name || pai); for (const c of n.children || []) anda(c, n.name || pai); }; anda(r.root, '');
  let tot = 0; const pecas = r.meshes.map((m, i) => { const p = m.attributes.position.array, idx = m.index.array; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let k = 0; k < p.length; k += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[k + a]); mx[a] = Math.max(mx[a], p[k + a]); } tot += idx.length / 3;
    return { i, nome: nomes[i] || m.name, cor: m.color, tri: idx.length / 3, min: mn.map((v) => +v.toFixed(1)), max: mx.map((v) => +v.toFixed(1)), pos: Array.from(p), nor: m.attributes.normal ? Array.from(m.attributes.normal.array) : null, idx: Array.from(idx) }; });
  fs.writeFileSync(process.argv[3], JSON.stringify(pecas));
  for (const p of pecas) console.log(String(p.i).padStart(2), (p.nome || '').padEnd(34), String(p.tri).padStart(7), 'cor', p.cor ? p.cor.map((v) => v.toFixed(2)).join(',') : '-', 'caixa', p.min.join(','), '→', p.max.join(','));
  console.log('total de triângulos:', tot, '| peças:', pecas.length);
})().catch((e) => { console.log('ERRO', e.message); process.exit(1); });
